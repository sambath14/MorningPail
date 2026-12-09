import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchCamera } from 'react-native-image-picker';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { RiderRouteResponse, RiderStop } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import BottomSheet from '../../../Components/Modals/BottomSheet';
import { enqueueOfflineAction } from '../../../Hooks/OfflineQueue';
import { useCameraPermission } from '../../../Hooks/useCameraPermission';
import { useLocationPermission } from '../../../Hooks/useLocationPermission';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const FAILURE_REASONS = [
  'Customer unavailable',
  'Gate / Door locked',
  'Wrong address',
  'Customer refused delivery',
];

const StopDetails: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'StopDetails'>>();
  const stopId = route.params?.stopId ?? '';

  const locationPerm = useLocationPermission();
  const cameraPerm = useCameraPermission();

  const [stop, setStop] = useState<RiderStop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reasonSheet, setReasonSheet] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [coordsCache, setCoordsCache] = useState<{
    lat?: number;
    lng?: number;
    gpsTime?: string;
  }>({});
  const actionLockRef = useRef(false);
  const isMountedRef = useRef(true);

  const loadStop = useCallback(async () => {
    if (!stopId) {
      if (isMountedRef.current) {
        setError('Missing stop ID');
        setLoading(false);
      }
      return;
    }
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await get<RiderRouteResponse>(ENDPOINTS.RIDER_ROUTE);
      const found = (data?.stops ?? []).find(s => s.stopId === stopId) ?? null;
      if (!isMountedRef.current) {
        return;
      }
      if (!found) {
        setError('Stop not found in today’s route');
      } else {
        setStop(found);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(extractErrorMessage(err));
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [stopId]);

  const captureLocationSafely = useCallback(async () => {
    if (isMountedRef.current) {
      setLocating(true);
    }
    try {
      const pos = await locationPerm.getCurrentPosition();
      if (pos) {
        const captured = {
          lat: pos.lat,
          lng: pos.lng,
          gpsTime: new Date(pos.timestamp).toISOString(),
        };
        if (isMountedRef.current) {
          setCoordsCache(captured);
        }
        return captured;
      }
      return coordsCache;
    } finally {
      if (isMountedRef.current) {
        setLocating(false);
      }
    }
  }, [coordsCache, locationPerm]);

  useEffect(() => {
    isMountedRef.current = true;
    loadStop();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadStop]);

  const handleDelivered = async () => {
    if (actionLockRef.current || capturing || !stopId) {
      return;
    }
    actionLockRef.current = true;
    setCapturing(true);

    try {
      const camStatus = await cameraPerm.request();
      if (camStatus === 'blocked') {
        Alert.alert(
          'Camera permission blocked',
          'Please enable Camera access in Settings to capture delivery proof.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open settings', onPress: cameraPerm.openSettings },
          ],
        );
        return;
      }
      if (camStatus === 'denied') {
        Toast('Camera permission is required to capture delivery proof');
        return;
      }

      const coords = await captureLocationSafely();
      const result = await launchCamera({
        mediaType: 'photo',
        quality: 0.7,
        includeBase64: true,
        saveToPhotos: false,
      });

      if (result.didCancel) {
        return;
      }
      if (result.errorCode) {
        Alert.alert(
          'Camera unavailable',
          result.errorMessage ?? 'Unable to open camera on this device.',
        );
        return;
      }

      const asset = result.assets?.[0];
      const photoUri = asset?.uri ?? '';
      const photoBase64 = asset?.base64
        ? `data:${asset.type ?? 'image/jpeg'};base64,${asset.base64}`
        : undefined;

      if (!photoUri && !photoBase64) {
        Toast('Photo proof is required for delivery');
        return;
      }

      navigation.navigate('PhotoConfirm', {
        stopId,
        photoUri,
        photoBase64,
        lat: coords.lat,
        lng: coords.lng,
        gpsTime: coords.gpsTime ?? new Date().toISOString(),
      });
    } catch {
      Toast('Unable to complete camera capture');
    } finally {
      setCapturing(false);
      actionLockRef.current = false;
    }
  };

  const handleNotDelivered = async (reason: string) => {
    if (actionLockRef.current || !stopId) {
      return;
    }
    actionLockRef.current = true;
    setReasonSheet(false);
    try {
      const coords = await captureLocationSafely();
      enqueueOfflineAction({
        stopId,
        action: 'not_delivered',
        reason,
        lat: coords.lat,
        lng: coords.lng,
        gpsTime: coords.gpsTime,
      });
      Toast(`Queued Not Delivered: ${reason}`);
      navigation.goBack();
    } finally {
      actionLockRef.current = false;
    }
  };

  if (loading && stop === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Stop Details" showBack dark />
        <Loader message="Loading stop..." dark />
      </SafeAreaView>
    );
  }

  const isLocationOff =
    locationPerm.status === 'gps_off' ||
    locationPerm.status === 'denied' ||
    locationPerm.status === 'blocked';

  const locationStatusLabel = locating
    ? 'Locating...'
    : locationPerm.status === 'granted'
      ? 'Ready'
      : 'Off';

  const locationStatusColor = locating
    ? DarkTheme.warning
    : locationPerm.status === 'granted'
      ? DarkTheme.success
      : DarkTheme.error;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Stop Details" showBack dark />

      {error || !stop ? (
        <ErrorState
          message={error ?? 'Stop not found'}
          onRetry={loadStop}
          dark
        />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            {isLocationOff ? (
              <View style={styles.gpsBanner}>
                <Text style={styles.gpsBannerText}>
                  Location is off. Turn it on to record delivery locations
                </Text>
                <TouchableOpacity
                  style={styles.turnOnBtn}
                  onPress={locationPerm.openSettings}
                >
                  <Text style={styles.turnOnText}>Turn on</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.locationRow}>
              <Text style={styles.locationLabel}>Location:</Text>
              <Text
                style={[styles.locationStatus, { color: locationStatusColor }]}
              >
                {locationStatusLabel}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.label}>Customer</Text>
              <Text style={styles.name}>{stop.customer?.name ?? 'Customer'}</Text>
              <Text style={styles.address}>
                {stop.customer?.address ?? 'Address unavailable'}
              </Text>
            </View>

            {stop.customer?.instructions ? (
              <View style={styles.card}>
                <Text style={styles.label}>Delivery Instructions</Text>
                <Text style={styles.instructions}>
                  {stop.customer.instructions}
                </Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.label}>Items to Deliver</Text>
              {(stop.items ?? []).map((item, idx) => (
                <Text key={`${item.productName}_${idx}`} style={styles.item}>
                  • {item.qty} × {item.productName} ({item.unit})
                </Text>
              ))}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.failBtn}
              onPress={() => setReasonSheet(true)}
              disabled={capturing}
            >
              <Text style={styles.failText}>Not Delivered</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deliverBtn}
              onPress={handleDelivered}
              disabled={capturing}
            >
              <Text style={styles.deliverText}>
                {capturing ? 'Opening Camera...' : 'Mark Delivered'}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <BottomSheet
        visible={reasonSheet}
        title="Select Reason"
        onClose={() => setReasonSheet(false)}
        dark
      >
        <View style={styles.reasonList}>
          {FAILURE_REASONS.map(reason => (
            <TouchableOpacity
              key={reason}
              style={styles.reasonBtn}
              onPress={() => handleNotDelivered(reason)}
            >
              <Text style={styles.reasonText}>{reason}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  gpsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DarkTheme.errorContainer,
    borderRadius: MS(12),
    padding: MS(12),
    marginBottom: VS(12),
  },
  gpsBannerText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: DarkTheme.onErrorContainer,
    marginRight: HS(8),
  },
  turnOnBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: HS(12),
    paddingVertical: VS(6),
    borderRadius: MS(8),
  },
  turnOnText: {
    fontFamily: Fonts.bold,
    fontSize: MS(12),
    color: '#FFFFFF',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(6),
    backgroundColor: DarkTheme.surface,
    paddingHorizontal: HS(14),
    paddingVertical: VS(10),
    borderRadius: MS(10),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    marginBottom: VS(14),
  },
  locationLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: DarkTheme.onSurfaceVariant,
  },
  locationStatus: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    fontWeight: '700',
  },
  card: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(14),
    padding: MS(16),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    marginBottom: VS(14),
  },
  label: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: DarkTheme.primary,
    textTransform: 'uppercase',
    marginBottom: VS(6),
  },
  name: {
    fontFamily: Fonts.bold,
    fontSize: MS(20),
    fontWeight: '700',
    color: DarkTheme.onSurface,
  },
  address: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: DarkTheme.onSurfaceVariant,
    lineHeight: MS(20),
  },
  instructions: {
    fontFamily: Fonts.medium,
    fontSize: MS(14),
    color: DarkTheme.warning,
    lineHeight: MS(20),
  },
  item: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(15),
    color: DarkTheme.onSurface,
    marginTop: VS(4),
  },
  footer: {
    flexDirection: 'row',
    gap: HS(12),
    padding: HS(16),
    backgroundColor: DarkTheme.surface,
    borderTopWidth: 1,
    borderTopColor: DarkTheme.outlineVariant,
  },
  failBtn: {
    flex: 1,
    height: VS(54),
    borderRadius: MS(14),
    backgroundColor: DarkTheme.errorContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  failText: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: DarkTheme.onErrorContainer,
  },
  deliverBtn: {
    flex: 1.4,
    height: VS(54),
    borderRadius: MS(14),
    backgroundColor: DarkTheme.successBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliverText: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reasonList: { gap: VS(10) },
  reasonBtn: {
    backgroundColor: DarkTheme.surfaceVariant,
    padding: MS(16),
    borderRadius: MS(12),
  },
  reasonText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(15),
    color: DarkTheme.onSurface,
  },
});

export default StopDetails;
