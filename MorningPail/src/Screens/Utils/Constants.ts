import { Alert, Dimensions, Platform, ToastAndroid } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

const isIos = Platform.OS === 'ios';

export const Toast = (msg?: string): void => {
  if (!msg) {
    return;
  }
  if (!isIos) {
    ToastAndroid.show(msg, ToastAndroid.SHORT);
  } else {
    Alert.alert('', msg);
  }
};

export const MMKVStorage = createMMKV({ id: 'morningpail-storage' });

export const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } =
  Dimensions.get('window');

const guidelineBaseWidth = 375;
const guidelineBaseHeight = 812;

export const HS = (size: number): number =>
  (SCREEN_WIDTH / guidelineBaseWidth) * size;
export const VS = (size: number): number =>
  (SCREEN_HEIGHT / guidelineBaseHeight) * size;
export const MS = (size: number, factor = 0.5): number =>
  size + (HS(size) - size) * factor;
