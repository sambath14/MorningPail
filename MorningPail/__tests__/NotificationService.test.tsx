import React from 'react';
import { act, create } from 'react-test-renderer';
import { Provider } from 'react-redux';
import {
  deleteToken,
  getToken,
  isDeviceRegisteredForRemoteMessages,
  onMessage,
  registerDeviceForRemoteMessages,
  requestPermission,
} from '@react-native-firebase/messaging';
import notifee, {
  AndroidImportance,
} from '@notifee/react-native';
import { PermissionsAndroid, Platform } from 'react-native';
import * as ApiClient from '../src/ApiClient/ApiClient';
import { ENDPOINTS } from '../src/ApiClient/Constants';
import NotificationProvider from '../src/Components/NotificationProvider/NotificationProvider';
import { logout, setCredentials } from '../src/Hooks/Redux/Auth';
import { store } from '../src/Hooks/Redux/Store';
import { Storage } from '../src/Hooks/Storage';
import {
  DEFAULT_NOTIFICATION_CHANNEL_ID,
  getDeviceFcmToken,
  handleForegroundMessage,
  initializeDefaultNotificationChannel,
  requestNotificationPermission,
  routeNotification,
  saveRefreshedFcmToken,
} from '../src/Services/NotificationService';

const authenticateCustomer = () => {
  store.dispatch(
    setCredentials({
      token: 'auth-token',
      user: {} as never,
      role: 'customer',
    }),
  );
};

describe('NotificationService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    act(() => {
      store.dispatch(logout.fulfilled(undefined, 'test'));
    });
    Storage.clearFcmToken();
  });

  it('requests Android 13 notification permission and handles denial', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
    jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);

    await expect(requestNotificationPermission()).resolves.toBe(false);
    expect(PermissionsAndroid.request).toHaveBeenCalledWith(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
  });

  it('requests Android 13 permission before retrieving an FCM token', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
    const permissionRequest = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    jest.mocked(getToken).mockResolvedValue('android-fcm-token');

    await expect(getDeviceFcmToken()).resolves.toBe('android-fcm-token');

    expect(PermissionsAndroid.request).toHaveBeenCalledWith(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    expect(permissionRequest.mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(getToken).mock.invocationCallOrder[0],
    );
  });

  it('creates a high-importance Android notification channel', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    await initializeDefaultNotificationChannel();

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: DEFAULT_NOTIFICATION_CHANNEL_ID,
      name: 'MorningPail Updates',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
    });
  });

  it('displays foreground FCM messages through Notifee', async () => {
    await handleForegroundMessage({
      data: { type: 'DELIVERY_COMPLETED' },
    });

    expect(notifee.displayNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Delivery Completed',
        body: 'Your delivery has been completed.',
        data: { type: 'DELIVERY_COMPLETED' },
        android: expect.objectContaining({
          channelId: DEFAULT_NOTIFICATION_CHANNEL_ID,
          importance: AndroidImportance.HIGH,
        }),
      }),
    );
  });

  it('connects the foreground FCM listener to Notifee display', async () => {
    let tree: ReturnType<typeof create> | undefined;
    await act(async () => {
      tree = create(
        <Provider store={store}>
          <NotificationProvider>
            <></>
          </NotificationProvider>
        </Provider>,
      );
    });

    const foregroundListener = jest.mocked(onMessage).mock.calls[0]?.[1];
    expect(foregroundListener).toBeDefined();
    await act(async () => {
      await foregroundListener?.({
        notification: { title: 'Low Wallet Balance', body: 'Please top up' },
      });
    });
    expect(notifee.displayNotification).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Low Wallet Balance' }),
    );
    await act(async () => tree?.unmount());
  });

  it('retrieves and stores a device FCM token for login', async () => {
    jest.mocked(getToken).mockResolvedValue('customer-fcm-token');

    await expect(getDeviceFcmToken()).resolves.toBe('customer-fcm-token');
    expect(Storage.getFcmToken()).toBe('customer-fcm-token');
  });

  it('requests iOS permission and registers remote messages before getting a token', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.mocked(requestPermission).mockResolvedValue(1);
    jest.mocked(isDeviceRegisteredForRemoteMessages).mockReturnValue(false);
    jest.mocked(registerDeviceForRemoteMessages).mockResolvedValue(undefined);
    jest.mocked(getToken).mockResolvedValue('ios-fcm-token');

    await expect(getDeviceFcmToken()).resolves.toBe('ios-fcm-token');

    const permissionOrder =
      jest.mocked(requestPermission).mock.invocationCallOrder[0];
    const registrationOrder =
      jest.mocked(registerDeviceForRemoteMessages).mock.invocationCallOrder[0];
    const tokenOrder = jest.mocked(getToken).mock.invocationCallOrder[0];
    expect(permissionOrder).toBeLessThan(registrationOrder);
    expect(registrationOrder).toBeLessThan(tokenOrder);
  });

  it('warns without logging token data when getToken returns empty', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.mocked(getToken).mockResolvedValue('');

    await expect(getDeviceFcmToken()).resolves.toBe('');
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('FCM returned an empty device token'),
    );
    expect(Storage.getFcmToken()).toBeNull();
  });

  it('updates and clears the stored token on refresh', () => {
    saveRefreshedFcmToken('refreshed-fcm-token');
    expect(Storage.getFcmToken()).toBe('refreshed-fcm-token');

    saveRefreshedFcmToken();
    expect(Storage.getFcmToken()).toBeNull();
  });

  it('calls backend logout before deleting and clearing the FCM token', async () => {
    authenticateCustomer();
    Storage.setFcmToken('customer-fcm-token');
    const post = jest.spyOn(ApiClient, 'post').mockImplementation(async () => {
      expect(Storage.getToken()).toBe('auth-token');
      return undefined;
    });
    jest.mocked(deleteToken).mockResolvedValue(undefined);

    await store.dispatch(logout());

    expect(post).toHaveBeenCalledWith(ENDPOINTS.AUTH_LOGOUT, {
      fcmToken: 'customer-fcm-token',
    });
    expect(deleteToken).toHaveBeenCalled();
    expect(Storage.getFcmToken()).toBeNull();
    expect(store.getState().auth.token).toBeNull();
  });

  it('completes logout if FCM token retrieval or deletion fails', async () => {
    authenticateCustomer();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(ApiClient, 'post').mockRejectedValue(new Error('API offline'));
    jest.mocked(getToken).mockRejectedValue(new Error('FCM unavailable'));
    jest.mocked(deleteToken).mockRejectedValue(new Error('FCM unavailable'));

    await expect(store.dispatch(logout())).resolves.toMatchObject({
      type: logout.fulfilled.type,
    });
    expect(Storage.getFcmToken()).toBeNull();
    expect(store.getState().auth.token).toBeNull();
  });

  it('routes delivery and wallet notification taps to customer screens', () => {
    store.dispatch(setCredentials({
      token: 'auth-token',
      user: {} as never,
      role: 'customer',
    }));
    jest.spyOn(ApiClient.navigationRef, 'isReady').mockReturnValue(true);
    const navigate = jest
      .spyOn(ApiClient.navigationRef, 'navigate')
      .mockImplementation(() => undefined);

    routeNotification({ type: 'DELIVERY_COMPLETED' });
    routeNotification({ type: 'LOW_WALLET_BALANCE' });

    expect(navigate).toHaveBeenNthCalledWith(1, 'Notifications');
    expect(navigate).toHaveBeenNthCalledWith(2, 'ConsumerTabs', {
      screen: 'Wallet',
    });
  });
});
