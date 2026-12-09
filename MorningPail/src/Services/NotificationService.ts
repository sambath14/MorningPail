import {
  AuthorizationStatus,
  getMessaging,
  getToken,
  isDeviceRegisteredForRemoteMessages,
  registerDeviceForRemoteMessages,
  requestPermission,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import notifee, {
  AndroidImportance,
  EventType,
  Notification,
} from '@notifee/react-native';
import { PermissionsAndroid, Platform } from 'react-native';
import { navigationRef } from '../ApiClient/ApiClient';
import { store } from '../Hooks/Redux/Store';
import { Storage } from '../Hooks/Storage';

export const DEFAULT_NOTIFICATION_CHANNEL_ID = 'morningpail_default';

let pendingNotificationData: Record<string, string> | undefined;

const getStringData = (
  data?: Record<string, unknown>,
): Record<string, string> | undefined => {
  if (!data) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(data).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
};

const getNotificationType = (data?: Record<string, unknown>): string => {
  const type =
    data?.type ??
    data?.event ??
    data?.notificationType ??
    data?.notification_type;
  return typeof type === 'string' ? type.toUpperCase() : '';
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      if (Number(Platform.Version) < 33) {
        return true;
      }
      const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
      const result = await PermissionsAndroid.request(permission);
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    if (Platform.OS === 'ios') {
      const authorizationStatus = await requestPermission(getMessaging());
      return (
        authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        authorizationStatus === AuthorizationStatus.PROVISIONAL
      );
    }

    return false;
  } catch (error) {
    console.warn('Unable to request notification permission.', error);
    return false;
  }
};

export const initializeDefaultNotificationChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }
  await notifee.createChannel({
    id: DEFAULT_NOTIFICATION_CHANNEL_ID,
    name: 'MorningPail Updates',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibration: true,
  });
};

const getNotificationContent = (
  remoteMessage?: RemoteMessage,
): { title: string; body: string; data?: Record<string, string> } => {
  const notification = remoteMessage?.notification;
  const data = getStringData(remoteMessage?.data);
  const type = getNotificationType(data);
  const defaultContent: Record<string, { title: string; body: string }> = {
    CUSTOMER_LOGIN: {
      title: 'Customer Login',
      body: 'You are signed in to MorningPail.',
    },
    CUSTOMER_LOGIN_SUCCESS: {
      title: 'Customer Login',
      body: 'You are signed in to MorningPail.',
    },
    DELIVERY_COMPLETED: {
      title: 'Delivery Completed',
      body: 'Your delivery has been completed.',
    },
    LOW_WALLET_BALANCE: {
      title: 'Low Wallet Balance',
      body: 'Your wallet balance is low. Please add funds.',
    },
  };
  const fallback = defaultContent[type];
  return {
    title: notification?.title ?? data?.title ?? fallback?.title ?? 'MorningPail',
    body: notification?.body ?? data?.body ?? fallback?.body ?? '',
    data,
  };
};

export const displayRemoteMessage = async (
  remoteMessage?: RemoteMessage,
): Promise<void> => {
  const { title, body, data } = getNotificationContent(remoteMessage);
  await notifee.displayNotification({
    title,
    body,
    data,
    android: {
      channelId: DEFAULT_NOTIFICATION_CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      sound: 'default',
      pressAction: { id: 'default' },
    },
  });
};

export const handleForegroundMessage = async (
  remoteMessage?: RemoteMessage,
): Promise<void> => {
  await displayRemoteMessage(remoteMessage);
};

export const handleBackgroundMessage = async (
  remoteMessage?: RemoteMessage,
): Promise<void> => {
  // Notification payloads are already displayed by Android/iOS in the background.
  if (!remoteMessage?.notification) {
    await displayRemoteMessage(remoteMessage);
  }
};

export const getDeviceFcmToken = async (): Promise<string> => {
  await requestNotificationPermission();

  const messagingInstance = getMessaging();
  try {
    if (
      Platform.OS === 'ios' &&
      !isDeviceRegisteredForRemoteMessages(messagingInstance)
    ) {
      await registerDeviceForRemoteMessages(messagingInstance);
    }

    const token = await getToken(messagingInstance);
    if (typeof token !== 'string' || token.trim().length === 0) {
      console.warn(
        'FCM returned an empty device token; verify Firebase native configuration and notification permissions.',
      );
      return '';
    }

    try {
      Storage.setFcmToken(token);
    } catch (error) {
      console.warn('Unable to cache the FCM token locally.', error);
    }
    return token;
  } catch (error) {
    const errorCode =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string'
        ? error.code
        : 'unknown';
    console.warn(
      'FCM token retrieval failed; verify Firebase native configuration, APNs setup, and notification permissions.',
      { code: errorCode },
    );
    throw error;
  }
};

export const saveRefreshedFcmToken = (token?: string): void => {
  if (token) {
    Storage.setFcmToken(token);
  } else {
    Storage.clearFcmToken();
  }
};

const routeForNotification = (
  data?: Record<string, unknown>,
): (() => void) | undefined => {
  const type = getNotificationType(data);
  if (type === 'LOW_WALLET_BALANCE') {
    return () =>
      navigationRef.navigate('ConsumerTabs', {
        screen: 'Wallet',
      });
  }
  if (type === 'DELIVERY_COMPLETED') {
    return () => navigationRef.navigate('Notifications');
  }
  if (type === 'CUSTOMER_LOGIN' || type === 'CUSTOMER_LOGIN_SUCCESS') {
    return () =>
      navigationRef.navigate('ConsumerTabs', {
        screen: 'Home',
      });
  }
  return undefined;
};

export const routeNotification = (
  data?: Record<string, unknown>,
): void => {
  if (store.getState().auth.role !== 'customer') {
    return;
  }
  const route = routeForNotification(data);
  if (!route) {
    return;
  }
  if (!navigationRef.isReady()) {
    pendingNotificationData = getStringData(data);
    return;
  }
  route();
};

export const onNotificationNavigationReady = (): void => {
  const data = pendingNotificationData;
  pendingNotificationData = undefined;
  if (data) {
    routeNotification(data);
  }
};

export const handleNotifeePress = (
  eventType: EventType,
  notification?: Notification,
): void => {
  if (eventType === EventType.PRESS || eventType === EventType.ACTION_PRESS) {
    routeNotification(notification?.data);
  }
};

export const handleRemoteNotificationOpen = (
  remoteMessage?: RemoteMessage | null,
): void => {
  routeNotification(getStringData(remoteMessage?.data));
};

export const initializeNotificationPermissionsAndChannel =
  async (): Promise<void> => {
    try {
      await initializeDefaultNotificationChannel();
    } catch (error) {
      console.warn('Unable to create the default notification channel.', error);
    }
    await requestNotificationPermission();
  };
