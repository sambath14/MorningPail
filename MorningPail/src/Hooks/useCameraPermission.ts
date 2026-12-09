import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

export type CameraPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked';

export const useCameraPermission = () => {
  const [status, setStatus] = useState<CameraPermissionStatus>('undetermined');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const checkPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
      return true;
    }
    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.CAMERA,
      );
      if (granted && isMountedRef.current) {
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
      if (isMountedRef.current) {
        setStatus('granted');
      }
      return 'granted';
    }

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
      );
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        if (isMountedRef.current) {
          setStatus('granted');
        }
        return 'granted';
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        if (isMountedRef.current) {
          setStatus('blocked');
        }
        return 'blocked';
      }
      if (isMountedRef.current) {
        setStatus('denied');
      }
      return 'denied';
    } catch {
      if (isMountedRef.current) {
        setStatus('denied');
      }
      return 'denied';
    }
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  return useMemo(
    () => ({ status, request, openSettings }),
    [status, request, openSettings],
  );
};
