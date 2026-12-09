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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../../../Components/Icon/Icon';
import { useDispatch } from 'react-redux';
import { extractErrorMessage, get, post } from '../../../ApiClient/ApiClient';
import {
  RiderActionResult,
  RiderRouteResponse,
  RiderStop,
  ServerTimeResponse,
} from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import {
  getPendingOfflineActions,
  useOfflineSync,
} from '../../../Hooks/OfflineQueue';
import { logout } from '../../../Hooks/Redux/Auth';
import { AppDispatch } from '../../../Hooks/Redux/Store';
import { Storage } from '../../../Hooks/Storage';
import { useLocationPermission } from '../../../Hooks/useLocationPermission';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MMKVStorage, MS, Toast, VS } from '../../Utils/Constants';
import { OfflineQueueAction, RootStackParamList } from '../../Utils/Types';
import LocationPermission from '../LocationPermission/LocationPermission';

const LOCATION_PROMPTED_KEY = 'rider_location_prompted';

const Route: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch<AppDispatch>();

  const [showPermissionScreen, setShowPermissionScreen] = useState<boolean>(
    () => !MMKVStorage.getBoolean(LOCATION_PROMPTED_KEY),
  );
  useLocationPermission();
  const isMountedRef = React.useRef(true);
  const [gpsOff, setGpsOff] = useState<boolean>(false);
  const [routeData, setRouteData] = useState<RiderRouteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queuedStopIds, setQueuedStopIds] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [lockoutText, setLockoutText] = useState('');
  const [logoutModal, setLogoutModal] = useState(false);

  const submitQueuedAction = useCallback(
    async (action: OfflineQueueAction): Promise<RiderActionResult> => {
      if (action.action === 'delivered') {
        return post<RiderActionResult>(
          ENDPOINTS.RIDER_STOP_DELIVERED(action.stopId),
          {
            clientActionId: action.clientActionId,
            photoBase64: action.photoBase64 ?? '',
            lat: action.lat,
            lng: action.lng,
            gpsTime: action.gpsTime,
            deviceTime: action.deviceTime,
            offsetMs: action.offsetMs,
          },
        );
      }
      return post<RiderActionResult>(
        ENDPOINTS.RIDER_STOP_NOT_DELIVERED(action.stopId),
        {
          clientActionId: action.clientActionId,
          reason: action.reason ?? 'Customer unavailable',
          lat: action.lat,
          lng: action.lng,
          deviceTime: action.deviceTime,
          offsetMs: action.offsetMs,
        },
      );
    },
    [],
  );

  const handleRejected = useCallback(
    (_action: OfflineQueueAction, reason: string) => {
      Toast(`Delivery rejected: ${reason}`);
    },
    [],
  );

  const syncTimeOffset = useCallback(async () => {
    try {
      const res = await get<ServerTimeResponse>(ENDPOINTS.TIME);
      if (res?.serverTime) {
        const offset = new Date(res.serverTime).getTime() - Date.now();
        Storage.setServerTimeOffset(offset);
      }
    } catch {
      // Keep cached offsetMs when offline
    }
  }, []);

  const loadRoute = useCallback(async () => {
    if (isMountedRef.current) {
      setError(null);
    }
    await syncTimeOffset();
    try {
      const data = await get<RiderRouteResponse>(ENDPOINTS.RIDER_ROUTE);
      if (data?.serverTime) {
        const offset = new Date(data.serverTime).getTime() - Date.now();
        Storage.setServerTimeOffset(offset);
      }
      if (isMountedRef.current) {
        setRouteData(data);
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
  }, [syncTimeOffset]);

  const {
    isOnline,
    pendingCount,
    isSyncing,
    uploadingIndex,
    uploadingTotal,
    lastRejection,
    refreshPendingCount,
  } = useOfflineSync(submitQueuedAction, handleRejected, loadRoute);

  useEffect(() => {
    isMountedRef.current = true;
    if (!showPermissionScreen) {
      loadRoute();
    }
    return () => {
      isMountedRef.current = false;
    };
  }, [loadRoute, showPermissionScreen]);

  useFocusEffect(
    useCallback(() => {
      const pending = getPendingOfflineActions();
      refreshPendingCount();
      setQueuedStopIds(new Set(pending.map(p => p.stopId)));
    }, [refreshPendingCount]),
  );

  useEffect(() => {
    const updateCountdown = () => {
      const offset = Storage.getServerTimeOffset();
      const now = new Date(Date.now() + offset);
      const [hrsStr, minsStr] = (routeData?.lockoutTime ?? '07:00').split(':');
      const lockout = new Date(now);
      lockout.setHours(Number(hrsStr) || 7, Number(minsStr) || 0, 0, 0);
      if (now >= lockout) {
        setLockoutText(
          `${routeData?.lockoutTime ?? '07:00'} IST lockout reached`,
        );
        return;
      }
      const diff = lockout.getTime() - now.getTime();
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      setLockoutText(
        `${hrs}h ${mins}m to ${routeData?.lockoutTime ?? '07:00'} IST lockout`,
      );
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 30000);
    return () => clearInterval(timer);
  }, [routeData?.lockoutTime]);

  if (showPermissionScreen) {
    return (
      <LocationPermission
        onComplete={(_granted, isGpsOff) => {
          MMKVStorage.set(LOCATION_PROMPTED_KEY, true);
          setGpsOff(isGpsOff);
          setShowPermissionScreen(false);
        }}
      />
    );
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRoute();
    setRefreshing(false);
  };

  const openMaps = (lat: number | null, lng: number | null, label: string) => {
    if (lat === null || lng === null) {
      Toast('Customer coordinates unavailable');
      return;
    }
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`geo:${lat},${lng}?q=${encodeURIComponent(label)}`);
    });
  };

  const handleLogoutPress = () => {
    if (pendingCount > 0) {
      Toast(`Cannot logout: ${pendingCount} delivery action(s) pending sync`);
      return;
    }
    setLogoutModal(true);
  };

  const handleLogout = () => {
    setLogoutModal(false);
    dispatch(logout());
    navigation.reset({ index: 0, routes: [{ name: 'RoleSelect' }] });
  };

  const getSyncChip = () => {
    if (isSyncing && uploadingTotal > 0) {
      return {
        label: `Uploading ${uploadingIndex} of ${uploadingTotal}`,
        bg: DarkTheme.primarySoft,
        fg: DarkTheme.primary,
      };
    }
    if (pendingCount > 0) {
      return {
        label: `Offline, ${pendingCount} saved`,
        bg: DarkTheme.warningContainer,
        fg: DarkTheme.onWarningContainer,
      };
    }
    return {
      label: 'All synced',
      bg: DarkTheme.successContainer,
      fg: DarkTheme.onSuccessContainer,
    };
  };

  if (loading && routeData === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Rider Route" dark />
        <Loader message="Loading route..." dark />
      </SafeAreaView>
    );
  }

  const syncChip = getSyncChip();
  const pendingQueue = getPendingOfflineActions();
  const stops: RiderStop[] = (routeData?.stops ?? []).map(stop => {
    const queued = pendingQueue.find(q => q.stopId === stop.stopId);
    if (!queued) {
      return stop;
    }
    return {
      ...stop,
      status: queued.action,
      deliveredAt: queued.deviceTime,
      notDeliveredReason: queued.reason ?? null,
    };
  });

  const deliveredCount = stops.filter(s => s.status === 'delivered').length;
  const pendingStops = stops.filter(s => s.status === 'pending');
  const completedStops = stops.filter(s => s.status !== 'pending');
  const loadSummaryText = (routeData?.loadSummary ?? [])
    .map(l => `${l.totalQty}× ${l.productName} (${l.unit})`)
    .join(' • ');

  const startTimeIst =
    routeData?.deliveryWindow?.startTimeIst ?? routeData?.startTimeIst ?? '05:00';
  const lockoutTimeIst =
    routeData?.deliveryWindow?.lockoutTimeIst ?? routeData?.lockoutTime ?? '10:00';

  const nowISTHHMM = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  const isWithinWindow =
    nowISTHHMM >= startTimeIst && nowISTHHMM <= lockoutTimeIst;

  const handleConfirmBottlePickup = async (stopId: string) => {
    try {
      await post(ENDPOINTS.RIDER_BOTTLE_PICKUP(stopId));
      Toast('Bottle pickup confirmed');
      await loadRoute();
    } catch {
      Toast('Failed to confirm bottle pickup');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header
        title="Rider Route"
        dark
        rightElement={
          <TouchableOpacity
            onPress={handleLogoutPress}
            style={styles.logoutIcon}
          >
            <Icon
              name="logout"
              size={MS(22)}
              color={pendingCount > 0 ? DarkTheme.outline : DarkTheme.error}
            />
          </TouchableOpacity>
        }
      />

      {error && routeData === null ? (
        <ErrorState message={error} onRetry={loadRoute} dark />
      ) : (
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
          {gpsOff ? (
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

          {!isOnline ? (
            <View style={styles.offlineBanner}>
              <Icon
                name="wifi_off"
                size={MS(18)}
                color={DarkTheme.onWarningContainer}
              />
              <Text style={styles.offlineText}>
                No internet. Deliveries are saved on this phone and upload
                automatically.
              </Text>
            </View>
          ) : null}

          {lastRejection ? (
            <View style={styles.rejectionBanner}>
              <Text style={styles.rejectionText}>
                Last sync rejection: {lastRejection}
              </Text>
            </View>
          ) : null}

          <View style={styles.statusBanner}>
            <View style={styles.rowBetween}>
              <Text style={styles.lockoutText}>
                Delivery window: {startTimeIst} – {lockoutTimeIst} IST · {lockoutText}
              </Text>
              <View style={[styles.syncPill, { backgroundColor: syncChip.bg }]}>
                <Text style={[styles.syncText, { color: syncChip.fg }]}>
                  {syncChip.label}
                </Text>
              </View>
            </View>
            {!isWithinWindow ? (
              <Text style={[styles.lockoutText, { marginTop: VS(4), color: DarkTheme.error }]}>
                Delivery actions are locked outside {startTimeIst} – {lockoutTimeIst} IST.
              </Text>
            ) : null}
          </View>

          <View style={styles.progressCard}>
            <Text style={styles.progressTitle}>
              {deliveredCount} / {stops.length} Stops Delivered
            </Text>
            <Text style={[styles.loadSummary, { fontWeight: '700', marginTop: VS(6) }]}>
              Today's Load / Products to Take:
            </Text>
            {(routeData?.loadSummary ?? []).length === 0 ? (
              <Text style={styles.loadSummary}>No products to load</Text>
            ) : (
              (routeData?.loadSummary ?? []).map((item, idx) => (
                <Text key={`${item.productName}-${idx}`} style={styles.loadSummary}>
                  • {item.productName} ({item.unit}): {item.totalCount ?? item.totalQty}
                </Text>
              ))
            )}
          </View>

          {stops.length === 0 ? (
            <EmptyState
              title="No stops assigned today"
              subtitle="Pull down to refresh your route."
              dark
            />
          ) : (
            <>
              <Text style={styles.sectionTitle}>
                Pending Stops ({pendingStops.length})
              </Text>
              {pendingStops.map(stop => (
                <View key={stop.stopId} style={styles.stopCard}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() =>
                      navigation.navigate('StopDetails', {
                        stopId: stop.stopId,
                      })
                    }
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.stopSeq}>Stop #{stop.order}</Text>
                      <Text style={styles.pendingTag}>PENDING</Text>
                    </View>
                    <Text style={styles.customerName}>
                      {stop.customer?.name ?? 'Customer'}
                    </Text>
                    <Text style={styles.address}>
                      {stop.customer?.address ?? 'Address unavailable'}
                    </Text>
                    <Text style={styles.itemsText}>
                      {(stop.items ?? [])
                        .map(i => `${i.qty}× ${i.productName} (${i.unit})`)
                        .join(' • ')}
                    </Text>
                    {stop.pendingBottleReturn ? (
                      <Text style={[styles.itemsText, { color: DarkTheme.warning, marginTop: VS(4) }]}>
                        Collect Empty Bottles: {stop.pendingBottleReturn.bottleCount}
                      </Text>
                    ) : null}
                  </TouchableOpacity>

                  <View style={styles.stopActions}>
                    <TouchableOpacity
                      style={styles.navBtn}
                      onPress={() =>
                        openMaps(
                          stop.customer?.lat ?? null,
                          stop.customer?.lng ?? null,
                          stop.customer?.name ?? 'Customer',
                        )
                      }
                    >
                      <Icon
                        name="navigation"
                        size={MS(18)}
                        color={DarkTheme.onPrimaryContainer}
                      />
                      <Text style={styles.navBtnText}>Navigate</Text>
                    </TouchableOpacity>
                    {stop.pendingBottleReturn ? (
                      <TouchableOpacity
                        style={[styles.navBtn, { backgroundColor: DarkTheme.warningContainer }]}
                        onPress={() => handleConfirmBottlePickup(stop.stopId)}
                      >
                        <Text style={[styles.navBtnText, { color: DarkTheme.onWarningContainer }]}>
                          Pickup Bottles
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      style={[styles.openBtn, !isWithinWindow && { opacity: 0.45 }]}
                      disabled={!isWithinWindow}
                      onPress={() =>
                        navigation.navigate('StopDetails', {
                          stopId: stop.stopId,
                        })
                      }
                    >
                      <Text style={styles.openBtnText}>
                        {isWithinWindow ? 'Deliver / Update' : 'Outside Window'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              <Text style={styles.sectionTitle}>
                Completed ({completedStops.length})
              </Text>
              {completedStops.map(stop => {
                const isWaitingSync = queuedStopIds.has(stop.stopId);
                return (
                  <View
                    key={stop.stopId}
                    style={[styles.stopCard, styles.completedCard]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.customerName}>
                        {stop.customer?.name ?? 'Customer'}
                      </Text>
                      <Text
                        style={
                          stop.status === 'delivered'
                            ? styles.doneTag
                            : styles.failTag
                        }
                      >
                        {stop.status.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.address}>
                      {stop.customer?.address ?? ''}
                    </Text>
                    <View style={styles.completedMetaRow}>
                      <Text style={styles.completedTime}>
                        {stop.deliveredAt
                          ? new Date(stop.deliveredAt).toLocaleTimeString(
                              'en-IN',
                              { hour: 'numeric', minute: '2-digit' },
                            )
                          : 'Recorded'}{' '}
                        • Location recorded
                      </Text>
                      <Icon
                        name={isWaitingSync ? 'schedule' : 'check_circle'}
                        size={MS(16)}
                        color={
                          isWaitingSync ? DarkTheme.warning : DarkTheme.success
                        }
                      />
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      )}

      <ConfirmModal
        visible={logoutModal}
        title="Logout Rider?"
        message="You will be returned to role selection."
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
  gpsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DarkTheme.errorContainer,
    borderRadius: MS(12),
    padding: MS(12),
    marginBottom: VS(10),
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
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: DarkTheme.warningContainer,
    borderRadius: MS(12),
    padding: MS(12),
    marginBottom: VS(10),
  },
  offlineText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: DarkTheme.onWarningContainer,
  },
  rejectionBanner: {
    backgroundColor: DarkTheme.errorContainer,
    borderRadius: MS(10),
    padding: MS(10),
    marginBottom: VS(10),
  },
  rejectionText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: DarkTheme.onErrorContainer,
  },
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
    opacity: 0.78,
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
  failTag: {
    fontFamily: Fonts.bold,
    fontSize: MS(11),
    color: DarkTheme.error,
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
  completedMetaRow: {
    marginTop: VS(8),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  completedTime: {
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: DarkTheme.outline,
  },
});

export default Route;
