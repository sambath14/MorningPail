import { createNotification } from './notification.service';
import { sendCustomerPush } from './fcm.service';

export async function notifyCustomer(
  customerId: string,
  notification: {
    title: string;
    body: string;
    type: string;
    data: Record<string, string>;
  }
) {
  try {
    await createNotification(
      customerId,
      notification.title,
      notification.body,
      notification.type
    );
  } catch (error) {
    console.error('Failed to save customer in-app notification.', error);
  }

  try {
    await sendCustomerPush(
      customerId,
      { title: notification.title, body: notification.body },
      notification.data
    );
  } catch (error) {
    console.error('Failed to look up tokens or send customer FCM notification.', error);
  }
}
