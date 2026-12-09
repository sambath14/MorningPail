import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Geolocation from '@react-native-community/geolocation';
import { launchCamera } from 'react-native-image-picker';
import Header from '../../../Components/Header/Header';
import BottomSheet from '../../../Components/Modals/BottomSheet';
import { enqueueOfflineAction } from '../../../Hooks/OfflineQueue';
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

  const [reasonSheet, setReasonSheet] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [locationState, setLocationState] = useState<
    'locating' | 'ready' | 'off'
  >('locating');
  const [coordsCache, setCoordsCache] = useState<{
    latitude?: number;
    longitude?: number;
    gpsTime?: string;
  }>({});
  const actionLockRef = useRef(false);

  const captureLocation = useCallback(async (): Promise<{
    latitude?: number;
    longitude?: number;
    gpsTime?: string;
  }> => {
    setLocationState('locating');
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        setLocationState('off');
        return {};
      }
    }

    return new Promise(resolve => {
      Geolocation.getCurrentPosition(
        pos => {
          const captured = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            gpsTime: new Date(pos.timestamp || Date.now()).toISOString(),
          };
          setCoordsCache(captured);
          setLocationState('ready');
          resolve(captured);
        },
        () => {
          setLocationState('off');
          resolve(coordsCache);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 },
      );
    });
  }, [coordsCache]);

  useEffect(() => {
    captureLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDelivered = async () => {
    if (actionLockRef.current || capturing) {
      return;
    }
    actionLockRef.current = true;
    setCapturing(true);

    try {
      const coords = await captureLocation();
      const result = await launchCamera({
        mediaType: 'photo',
        quality: 0.7,
        saveToPhotos: false,
      });

      if (result.didCancel) {
        return;
      }

      const photoUri =
        result.assets?.[0]?.uri ?? `mock_proof_${stopId}_${Date.now()}.jpg`;

      navigation.navigate('PhotoConfirm', {
        stopId,
        photoUri,
        latitude: coords.latitude,
        longitude: coords.longitude,
        gpsTime: coords.gpsTime ?? new Date().toISOString(),
      } as RootStackParamList['PhotoConfirm']);
    } catch {
      navigation.navigate('PhotoConfirm', {
        stopId,
        photoUri: `mock_proof_${stopId}_${Date.now()}.jpg`,
        latitude: coordsCache.latitude,
        longitude: coordsCache.longitude,
      });
    } finally {
      setCapturing(false);
      actionLockRef.current = false;
    }
  };

  const handleNotDelivered = async (reason: string) => {
    if (actionLockRef.current) {
      return;
    }
    actionLockRef.current = true;
    setReasonSheet(false);
    try {
      const coords = await captureLocation();
      enqueueOfflineAction({
        stopId,
        action: 'not_delivered',
        reason,
        latitude: coords.latitude,
        longitude: coords.longitude,
        gpsTime: coords.gpsTime,
      });
      Toast(`Queued Not Delivered: ${reason}`);
      navigation.goBack();
    } finally {
      actionLockRef.current = false;
    }
  };

  const locationStatusColor =
    locationState === 'ready'
      ? DarkTheme.success
      : locationState === 'locating'
        ? DarkTheme.warning
        : DarkTheme.error;

  const locationStatusLabel =
    locationState === 'ready'
      ? 'Ready'
      : locationState === 'locating'
        ? 'Locating...'
        : 'Off';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Stop Details" showBack dark />

      <ScrollView contentContainerStyle={styles.content}>
        {locationState === 'off' ? (
          <View style={styles.gpsBanner}>
            <Text style={styles.gpsBannerText}>
              Location is off. Turn it on to record delivery locations
            </Text>
            <TouchableOpacity
              style={styles.turnOnBtn}
              onPress={() => Linking.openSettings()}
            >
              <Text style={styles.turnOnText}>Turn on</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.locationRow}>
          <Text style={styles.locationLabel}>Location:</Text>
          <Text style={[styles.locationStatus, { color: locationStatusColor }]}>
            {locationStatusLabel}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Customer</Text>
          <Text style={styles.name}>Ananya Sharma</Text>
          <Text style={styles.address}>
            Flat 402, Greenview Apts, Indiranagar • Near Metro Pillar 64
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Delivery Instructions</Text>
          <Text style={styles.instructions}>
            Leave in insulated bag outside door. Do not ring bell before 6:30 AM.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Items to Deliver</Text>
          <Text style={styles.item}>• 2 × A2 Desi Cow Milk (500 ml)</Text>
          <Text style={styles.item}>• 1 × Malai Paneer (200 g)</Text>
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
