import { Dimensions, Platform, ToastAndroid } from "react-native"
import { createMMKV } from "react-native-mmkv"

const isIos = Platform.OS ==='ios'

export const Toast = (msg:any):void => {
    if (msg && !isIos) {
        ToastAndroid.show(msg,ToastAndroid.SHORT)
    }
}

export const MMKVStorage = createMMKV();


const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');


const guidelineBaseWidth = 375;
const guidelineBaseHeight = 812;

const HS = (size:number) => (SCREEN_WIDTH / guidelineBaseWidth) * size;
const VS = (size:number) => (SCREEN_HEIGHT / guidelineBaseHeight) * size;
const MS = (size:number, factor = 0.5) => size + (HS(size) - size) * factor;

export { HS, VS, MS };
