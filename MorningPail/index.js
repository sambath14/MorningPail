/**
 * @format
 */

import { AppRegistry } from 'react-native';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import notifee from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import {
  handleBackgroundMessage,
  handleNotifeePress,
} from './src/Services/NotificationService';

setBackgroundMessageHandler(getMessaging(), handleBackgroundMessage);
notifee.onBackgroundEvent(async ({ type, detail }) => {
  handleNotifeePress(type, detail?.notification);
});

AppRegistry.registerComponent(appName, () => App);
