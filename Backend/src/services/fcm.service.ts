import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import { query } from '../config/db';

type FirebaseServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

let messagingClient: Messaging | null = null;
let warnedMissingCredentials = false;

function getErrorCode(error: unknown) {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String(error.code);
  }
  return error instanceof Error ? error.name : 'unknown';
}

function getMessagingClient(): Messaging | null {
  if (messagingClient) return messagingClient;

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!rawServiceAccount) {
    if (!warnedMissingCredentials) {
      console.warn('FCM is disabled: FIREBASE_SERVICE_ACCOUNT is not configured.');
      warnedMissingCredentials = true;
    }
    return null;
  }

  try {
    const serviceAccount = JSON.parse(rawServiceAccount) as FirebaseServiceAccount;
    if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
      throw new Error('Firebase service account is missing project_id, client_email, or private_key.');
    }
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');

    const defaultApp = getApps().find((app) => app.name === '[DEFAULT]');
    if (!defaultApp) {
      initializeApp({
        credential: cert({
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key,
        }),
      });
    }
    messagingClient = getMessaging();
    return messagingClient;
  } catch (error) {
    console.error(
      'FCM is disabled: FIREBASE_SERVICE_ACCOUNT could not be initialized.',
      getErrorCode(error)
    );
    return null;
  }
}

export async function registerCustomerFcmToken(customerId: string, token: string) {
  await query(
    `INSERT INTO customer_fcm_tokens (customer_id, token, active, updated_at)
     VALUES ($1, $2, true, now())
     ON CONFLICT (token) DO UPDATE
       SET customer_id = EXCLUDED.customer_id, active = true, updated_at = now()`,
    [customerId, token]
  );
}

export async function removeCustomerFcmToken(customerId: string, token?: string) {
  if (token) {
    await query(
      `DELETE FROM customer_fcm_tokens WHERE customer_id = $1 AND token = $2`,
      [customerId, token]
    );
    return;
  }

  await query(`DELETE FROM customer_fcm_tokens WHERE customer_id = $1`, [customerId]);
}

export async function sendCustomerPush(
  customerId: string,
  notification: { title: string; body: string },
  data: Record<string, string>
) {
  const messaging = getMessagingClient();
  const tokenRes = await query<{ token: string }>(
    `SELECT token FROM customer_fcm_tokens WHERE customer_id = $1 AND active = true`,
    [customerId]
  );
  if (!messaging) return { sent: 0 };
  if (tokenRes.rows.length === 0) {
    console.info('FCM delivery skipped: customer has no active device tokens.');
    return { sent: 0 };
  }

  let sent = 0;
  let failed = 0;
  let invalidated = 0;
  for (let offset = 0; offset < tokenRes.rows.length; offset += 500) {
    const tokens = tokenRes.rows.slice(offset, offset + 500).map((row) => row.token);
    try {
      const result = await messaging.sendEachForMulticast({
        tokens,
        notification,
        data,
      });
      sent += result.successCount;
      failed += result.failureCount;

      for (let index = 0; index < result.responses.length; index += 1) {
        const code = result.responses[index].error?.code;
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          try {
            await query(
              `UPDATE customer_fcm_tokens SET active = false, updated_at = now()
               WHERE token = $1 AND active = true`,
              [tokens[index]]
            );
            invalidated += 1;
          } catch (error) {
            console.error('Failed to deactivate an invalid FCM token.', getErrorCode(error));
          }
        } else if (result.responses[index].error) {
          console.error('FCM delivery failed for a customer token.', code ?? 'unknown');
        }
      }
    } catch (error) {
      failed += tokens.length;
      console.error('FCM multicast delivery failed.', getErrorCode(error));
    }
  }

  console.info(
    `FCM delivery completed: ${sent} sent, ${failed} failed, ${invalidated} invalid tokens deactivated.`
  );
  return { sent };
}
