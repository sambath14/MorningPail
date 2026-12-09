jest.mock('react-native-mmkv', () => {
  const store = new Map();
  return {
    createMMKV: () => ({
      getString: (k) => {
        const val = store.get(k);
        return typeof val === 'string' ? val : undefined;
      },
      getBoolean: (k) => {
        const val = store.get(k);
        return typeof val === 'boolean' ? val : undefined;
      },
      getNumber: (k) => {
        const val = store.get(k);
        return typeof val === 'number' ? val : undefined;
      },
      set: (k, v) => store.set(k, v),
      remove: (k) => store.delete(k),
      clearAll: () => store.clear(),
    }),
  };
});

jest.mock('@react-native-firebase/app', () => ({
  default: jest.fn(),
  getApp: jest.fn(),
  getApps: jest.fn(() => []),
  initializeApp: jest.fn(),
}));

jest.mock('@react-native-firebase/messaging', () => {
  const instance = {
    getToken: jest.fn(() => Promise.resolve('mock-fcm-token')),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
    isDeviceRegisteredForRemoteMessages: jest.fn(() => true),
  };
  return {
    AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2 },
    deleteToken: jest.fn(() => Promise.resolve()),
    getMessaging: jest.fn(() => instance),
    getToken: jest.fn(() => Promise.resolve('mock-fcm-token')),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
    isDeviceRegisteredForRemoteMessages: jest.fn(() => true),
    onMessage: jest.fn(() => jest.fn()),
    onNotificationOpenedApp: jest.fn(() => jest.fn()),
    onTokenRefresh: jest.fn(() => jest.fn()),
    requestPermission: jest.fn(() => Promise.resolve(1)),
    registerDeviceForRemoteMessages: jest.fn(() => Promise.resolve()),
    setBackgroundMessageHandler: jest.fn(),
  };
});

jest.mock('@notifee/react-native', () => {
  const instance = {
    createChannel: jest.fn(() => Promise.resolve('morningpail_default')),
    displayNotification: jest.fn(() => Promise.resolve('mock-notification')),
    onForegroundEvent: jest.fn(() => jest.fn()),
    onBackgroundEvent: jest.fn(),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
    requestPermission: jest.fn(() => Promise.resolve({ authorizationStatus: 1 })),
  };
  return {
    __esModule: true,
    AndroidImportance: { HIGH: 4 },
    EventType: { PRESS: 1, ACTION_PRESS: 2 },
    default: instance,
  };
});

jest.mock('react-native-razorpay', () => ({
  open: jest.fn(() =>
    Promise.resolve({
      razorpay_payment_id: 'pay_mock',
      razorpay_order_id: 'order_mock',
      razorpay_signature: 'sig_mock',
    }),
  ),
}));

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn((success) =>
    success({
      coords: { latitude: 12.9716, longitude: 77.5946 },
      timestamp: Date.now(),
    }),
  ),
  requestAuthorization: jest.fn(),
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
  setRNConfiguration: jest.fn(),
}));

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(() => Promise.resolve({ didCancel: true })),
  launchImageLibrary: jest.fn(() => Promise.resolve({ didCancel: true })),
}));

jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return (props) => React.createElement(Text, props, props.name || 'icon');
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => (props) =>
        React.createElement(Text, props, String(prop)),
    },
  );
});

const rn = require('react-native');
if (rn.PermissionsAndroid) {
  rn.PermissionsAndroid.check = jest.fn(() => Promise.resolve(true));
  rn.PermissionsAndroid.request = jest.fn(() => Promise.resolve('granted'));
  rn.PermissionsAndroid.requestMultiple = jest.fn(() =>
    Promise.resolve({
      'android.permission.ACCESS_FINE_LOCATION': 'granted',
      'android.permission.ACCESS_COARSE_LOCATION': 'granted',
    }),
  );
}
if (rn.Linking) {
  rn.Linking.openSettings = jest.fn(() => Promise.resolve());
}
