import { useCallback, useEffect, useState } from 'react';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

export type CameraPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked';

export const useCameraPermission = () => {
  const [status, setStatus] = useState<CameraPermissionStatus>('undetermined');

  const checkPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
      return true;
    }
    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.CAMERA,
      );
      if (granted) {
        setStatus('granted');
      }
      return granted;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    checkPermission();
  }, [checkPermission]);

  const request = useCallback(async (): Promise<CameraPermissionStatus> => {
    if (Platform.OS !== 'android') {
      setStatus('granted');
      return 'granted';
    }

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
      );
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        setStatus('granted');
        return 'granted';
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        setStatus('blocked');
        return 'blocked';
      }
      setStatus('denied');
      return 'denied';
    } catch {
      setStatus('denied');
      return 'denied';
    }
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  return { status, request, openSettings };
};
