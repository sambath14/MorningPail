import React, { PropsWithChildren, useEffect } from 'react';
import {
  getInitialNotification,
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';
import { useSelector } from 'react-redux';
import { RootState } from '../../Hooks/Redux/Store';
import {
  handleForegroundMessage,
  handleNotifeePress,
  handleRemoteNotificationOpen,
  initializeNotificationPermissionsAndChannel,
  saveRefreshedFcmToken,
} from '../../Services/NotificationService';

const NotificationProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const role = useSelector((state: RootState) => state.auth.role);
  const authToken = useSelector((state: RootState) => state.auth.token);

  useEffect(() => {
    initializeNotificationPermissionsAndChannel();

    const messagingInstance = getMessaging();
    const unsubscribeMessage = onMessage(
      messagingInstance,
      async remoteMessage => {
        try {
          await handleForegroundMessage(remoteMessage);
        } catch (error) {
          console.warn('Unable to display a foreground notification.', error);
        }
      },
    );

    const unsubscribeOpened = onNotificationOpenedApp(
      messagingInstance,
      handleRemoteNotificationOpen,
    );
    const unsubscribeNotifee = notifee.onForegroundEvent(({ type, detail }) => {
      handleNotifeePress(type, detail?.notification);
    });

    getInitialNotification(messagingInstance)
      .then(handleRemoteNotificationOpen)
      .catch(error => {
        console.warn('Unable to read the initial FCM notification.', error);
      });

    notifee
      .getInitialNotification()
      .then(initialNotification => {
        if (initialNotification?.notification) {
          handleNotifeePress(
            EventType.PRESS,
            initialNotification.notification,
          );
        }
      })
      .catch(error => {
        console.warn('Unable to read the initial Notifee notification.', error);
      });

    return () => {
      unsubscribeMessage();
      unsubscribeOpened();
      unsubscribeNotifee();
    };
  }, []);

  useEffect(() => {
    if (role !== 'customer' || !authToken) {
      return undefined;
    }

    return onTokenRefresh(getMessaging(), saveRefreshedFcmToken);
  }, [authToken, role]);

  return <>{children}</>;
};

export default NotificationProvider;
