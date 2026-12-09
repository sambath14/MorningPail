import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDispatch } from 'react-redux';
import { get, post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import { useOfflineSync } from '../../../Hooks/OfflineQueue';
import { logout } from '../../../Hooks/Redux/Auth';
import { Storage } from '../../../Hooks/Storage';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import {
  OfflineQueueAction,
  RiderStop,
  RootStackParamList,
} from '../../Utils/Types';

const MOCK_STOPS: RiderStop[] = [
  {
    id: 'stop_1',
    sequence: 1,
    customerName: 'Ananya Sharma',
    customerPhone: '9876543210',
    address: 'Flat 402, Greenview Apts, Indiranagar',
    landmark: 'Near Metro Pillar 64',
    deliveryInstructions: 'Leave in insulated bag outside door',
    latitude: 12.9784,
    longitude: 77.6408,
    items: [
      { productName: 'A2 Desi Cow Milk', unit: '500 ml', quantity: 2 },
      { productName: 'Malai Paneer', unit: '200 g', quantity: 1 },
    ],
    status: 'pending',
  },
  {
    id: 'stop_2',
    sequence: 2,
    customerName: 'Vikram Menon',
    customerPhone: '9845012345',
    address: '14, 12th Main, HAL 2nd Stage',
    landmark: 'Opposite Park',
    deliveryInstructions: 'Ring bell once',
    latitude: 12.9716,
    longitude: 77.6412,
    items: [{ productName: 'Full Cream Buffalo Milk', unit: '1 L', quantity: 1 }],
    status: 'pending',
  },
  {
    id: 'stop_3',
    sequence: 3,
    customerName: 'Priya Nair',
    customerPhone: '9900112233',
    address: 'B-12, Palm Meadows, Domlur',
    latitude: 12.9611,
    longitude: 77.6387,
    items: [{ productName: 'A2 Desi Cow Milk', unit: '500 ml', quantity: 1 }],
    status: 'delivered',
    completedAt: '6:12 AM IST',
  },
];

const Route: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();

  const [stops, setStops] = useState<RiderStop[]>(MOCK_STOPS);
  const [refreshing, setRefreshing] = useState(false);
  const [lockoutText, setLockoutText] = useState('00h 42m to 7:00 AM lockout');
  const [logoutModal, setLogoutModal] = useState(false);

  const submitQueuedAction = useCallback(async (action: OfflineQueueAction) => {
    await post(ENDPOINTS.RIDER_SYNC, action);
  }, []);

  const { isOnline, pendingCount, isSyncing } =
    useOfflineSync(submitQueuedAction);

  const loadRoute = useCallback(async () => {
    try {
      const data = await get<{
        stops: RiderStop[];
        serverTime?: string;
      }>(ENDPOINTS.RIDER_ROUTE);
      if (data?.serverTime) {
        const offset = new Date(data.serverTime).getTime() - Date.now();
        Storage.setServerTimeOffset(offset);
      }
      if (Array.isArray(data?.stops) && data.stops.length > 0) {
        setStops(data.stops);
      }
    } catch {
      // Keep mock stops when offline
    }
  }, []);

  useEffect(() => {
    loadRoute();
  }, [loadRoute]);

  useEffect(() => {
    const updateCountdown = () => {
      const offset = Storage.getServerTimeOffset();
      const now = new Date(Date.now() + offset);
      const lockout = new Date(now);
      lockout.setHours(7, 0, 0, 0);
      if (now >= lockout) {
        setLockoutText('7:00 AM IST lockout reached');
        return;
      }
      const diff = lockout.getTime() - now.getTime();
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      setLockoutText(`${hrs}h ${mins}m to 7:00 AM IST lockout`);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 30000);
    return () => clearInterval(timer);
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRoute();
    setRefreshing(false);
  };

  const openMaps = (lat: number, lng: number, label: string) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`geo:${lat},${lng}?q=${encodeURIComponent(label)}`);
    });
  };

  const handleLogout = () => {
    setLogoutModal(false);
    dispatch(logout());
    navigation.reset({ index: 0, routes: [{ name: 'RoleSelect' }] });
  };

  const deliveredCount = stops.filter(s => s.status === 'delivered').length;
  const pendingStops = stops.filter(s => s.status === 'pending');
  const completedStops = stops.filter(s => s.status !== 'pending');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="Rider Route"
        dark
        rightElement={
          <TouchableOpacity
            onPress={() => setLogoutModal(true)}
            style={styles.logoutIcon}
          >
            <Icon name="logout" size={MS(22)} color={DarkTheme.error} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={DarkTheme.primary}
          />
        }
      >
        {/* Sync & Lockout Banner */}
        <View style={styles.statusBanner}>
          <View style={styles.rowBetween}>
            <Text style={styles.lockoutText}>{lockoutText}</Text>
            <View
              style={[
                styles.syncPill,
                {
                  backgroundColor: isOnline
                    ? DarkTheme.successContainer
                    : DarkTheme.warningContainer,
                },
              ]}
            >
              <Text
                style={[
                  styles.syncText,
                  {
                    color: isOnline
                      ? DarkTheme.onSuccessContainer
                      : DarkTheme.onWarningContainer,
                  },
                ]}
              >
                {isSyncing
                  ? 'Syncing...'
                  : isOnline
                    ? pendingCount > 0
                      ? `Auto-syncing (${pendingCount})`
                      : 'Online • Synced'
                    : `Offline • ${pendingCount} queued`}
              </Text>
            </View>
          </View>
        </View>

        {/* Progress & Load Summary */}
        <View style={styles.progressCard}>
          <Text style={styles.progressTitle}>
            {deliveredCount} / {stops.length} Stops Delivered
          </Text>
          <Text style={styles.loadSummary}>
            Load: 3× A2 Cow Milk (500 ml) • 1× Buffalo Milk (1 L) • 1× Paneer
          </Text>
        </View>

        {/* Pending Stops */}
        <Text style={styles.sectionTitle}>
          Pending Stops ({pendingStops.length})
        </Text>
        {pendingStops.map(stop => (
          <View key={stop.id} style={styles.stopCard}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate('StopDetails', { stopId: stop.id })
              }
            >
              <View style={styles.rowBetween}>
                <Text style={styles.stopSeq}>Stop #{stop.sequence}</Text>
                <Text style={styles.pendingTag}>PENDING</Text>
              </View>
              <Text style={styles.customerName}>{stop.customerName}</Text>
              <Text style={styles.address}>{stop.address}</Text>
              <Text style={styles.itemsText}>
                {(stop.items ?? [])
                  .map(i => `${i.quantity}× ${i.productName} (${i.unit})`)
                  .join(' • ')}
              </Text>
            </TouchableOpacity>

            <View style={styles.stopActions}>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() =>
                  openMaps(stop.latitude, stop.longitude, stop.customerName)
                }
              >
                <Icon
                  name="navigation-variant"
                  size={MS(18)}
                  color={DarkTheme.onPrimaryContainer}
                />
                <Text style={styles.navBtnText}>Navigate</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.openBtn}
                onPress={() =>
                  navigation.navigate('StopDetails', { stopId: stop.id })
                }
              >
                <Text style={styles.openBtnText}>Deliver / Update</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {/* Completed Stops */}
        <Text style={styles.sectionTitle}>
          Completed ({completedStops.length})
        </Text>
        {completedStops.map(stop => (
          <View key={stop.id} style={[styles.stopCard, styles.completedCard]}>
            <View style={styles.rowBetween}>
              <Text style={styles.customerName}>{stop.customerName}</Text>
              <Text style={styles.doneTag}>DELIVERED</Text>
            </View>
            <Text style={styles.address}>{stop.address}</Text>
            {stop.completedAt ? (
              <Text style={styles.completedTime}>{stop.completedAt}</Text>
            ) : null}
          </View>
        ))}
      </ScrollView>

      <ConfirmModal
        visible={logoutModal}
        title="Logout Rider?"
        message="Any unsynced offline deliveries will remain safely queued."
        confirmLabel="Logout"
        danger
        dark
        onConfirm={handleLogout}
        onCancel={() => setLogoutModal(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  logoutIcon: { padding: MS(6) },
  statusBanner: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    marginBottom: VS(12),
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockoutText: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    fontWeight: '700',
    color: DarkTheme.warning,
  },
  syncPill: {
    paddingHorizontal: HS(10),
    paddingVertical: VS(4),
    borderRadius: MS(999),
  },
  syncText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(11),
    fontWeight: '600',
  },
  progressCard: {
    backgroundColor: DarkTheme.surfaceVariant,
    borderRadius: MS(14),
    padding: MS(16),
    marginBottom: VS(18),
  },
  progressTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(19),
    fontWeight: '700',
    color: DarkTheme.onSurface,
  },
  loadSummary: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: DarkTheme.onSurfaceVariant,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: DarkTheme.onSurfaceVariant,
    marginBottom: VS(10),
    marginTop: VS(6),
  },
  stopCard: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(16),
    padding: MS(16),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    marginBottom: VS(12),
  },
  completedCard: {
    opacity: 0.72,
  },
  stopSeq: {
    fontFamily: Fonts.bold,
    fontSize: MS(12),
    color: DarkTheme.primary,
  },
  pendingTag: {
    fontFamily: Fonts.bold,
    fontSize: MS(11),
    color: DarkTheme.warning,
  },
  doneTag: {
    fontFamily: Fonts.bold,
    fontSize: MS(11),
    color: DarkTheme.success,
  },
  customerName: {
    marginTop: VS(4),
    fontFamily: Fonts.bold,
    fontSize: MS(17),
    fontWeight: '700',
    color: DarkTheme.onSurface,
  },
  address: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: DarkTheme.onSurfaceVariant,
  },
  itemsText: {
    marginTop: VS(8),
    fontFamily: Fonts.medium,
    fontSize: MS(13),
    color: DarkTheme.primary,
  },
  stopActions: {
    flexDirection: 'row',
    gap: HS(10),
    marginTop: VS(14),
  },
  navBtn: {
    flex: 1,
    height: VS(48),
    borderRadius: MS(12),
    backgroundColor: DarkTheme.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: HS(6),
  },
  navBtnText: {
    fontFamily: Fonts.bold,
    fontSize: MS(14),
    fontWeight: '700',
    color: DarkTheme.onPrimaryContainer,
  },
  openBtn: {
    flex: 1.2,
    height: VS(48),
    borderRadius: MS(12),
    backgroundColor: DarkTheme.surfaceVariant,
    borderWidth: 1,
    borderColor: DarkTheme.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openBtnText: {
    fontFamily: Fonts.bold,
    fontSize: MS(14),
    fontWeight: '700',
    color: DarkTheme.onSurface,
  },
  completedTime: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: DarkTheme.outline,
  },
});

export default Route;
