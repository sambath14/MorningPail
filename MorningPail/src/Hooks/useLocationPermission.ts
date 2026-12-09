import { useCallback, useEffect, useState } from 'react';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export type LocationPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked'
  | 'gps_off';

export interface CapturedPosition {
  lat: number;
  lng: number;
  accuracy: number | null;
  timestamp: number;
}

export const useLocationPermission = () => {
  const [status, setStatus] =
    useState<LocationPermissionStatus>('undetermined');

  const checkPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
      return true;
    }
    try {
      const fine = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      const coarse = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      );
      const granted = fine || coarse;
      if (granted) {
        setStatus(prev => (prev === 'gps_off' ? 'gps_off' : 'granted'));
      }
      return granted;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    checkPermission();
  }, [checkPermission]);

  const request = useCallback(async (): Promise<LocationPermissionStatus> => {
    if (Platform.OS !== 'android') {
      try {
        Geolocation.requestAuthorization();
      } catch {
        // Ignore if unsupported
      }
      setStatus('granted');
      return 'granted';
    }

    try {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      ]);

      const fine =
        results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
      const coarse =
        results[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION];

      if (
        fine === PermissionsAndroid.RESULTS.GRANTED ||
        coarse === PermissionsAndroid.RESULTS.GRANTED
      ) {
        setStatus('granted');
        return 'granted';
      }

      if (
        fine === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ||
        coarse === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
      ) {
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

  const readPositionOnce = (
    highAccuracy: boolean,
  ): Promise<{ pos: CapturedPosition | null; errorCode?: number }> =>
    new Promise(resolve => {
      try {
        Geolocation.getCurrentPosition(
          position => {
            resolve({
              pos: {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                accuracy: position.coords.accuracy ?? null,
                timestamp: position.timestamp || Date.now(),
              },
            });
          },
          err => {
            resolve({ pos: null, errorCode: err?.code });
          },
          {
            enableHighAccuracy: highAccuracy,
            timeout: 8000,
            maximumAge: 10000,
          },
        );
      } catch {
        resolve({ pos: null });
      }
    });

  const getCurrentPosition =
    useCallback(async (): Promise<CapturedPosition | null> => {
      try {
        const hasPerm = await checkPermission();
        if (!hasPerm) {
          const reqStatus = await request();
          if (reqStatus !== 'granted') {
            return null;
          }
        }

        const first = await readPositionOnce(true);
        if (first.pos) {
          setStatus('granted');
          return first.pos;
        }

        // Retry once at low accuracy
        const retry = await readPositionOnce(false);
        if (retry.pos) {
          setStatus('granted');
          return retry.pos;
        }

        if (first.errorCode === 2 || retry.errorCode === 2) {
          setStatus('gps_off');
        } else if (first.errorCode === 1 || retry.errorCode === 1) {
          setStatus('denied');
        }
        return null;
      } catch {
        return null;
      }
    }, [checkPermission, request]);

  return { status, request, openSettings, getCurrentPosition };
};
