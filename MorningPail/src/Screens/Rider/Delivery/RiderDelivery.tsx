import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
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
import { extractErrorMessage, get, patch, post } from '../../../ApiClient/ApiClient';
import {
  RiderPickupItem,
  RiderRouteResponse,
  RiderStop,
} from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const RiderDelivery: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [routeData, setRouteData] = useState<RiderRouteResponse | null>(null);
  const [subTab, setSubTab] = useState<'pending' | 'completed' | 'pickup'>('pending');
  const [selectedStop, setSelectedStop] = useState<RiderStop | null>(null);
  const [confirmingPickupId, setConfirmingPickupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRoute = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await get<RiderRouteResponse>(ENDPOINTS.RIDER_ROUTE);
      setRouteData(data);
    } catch (err) {
      setError(extractErrorMessage(err) || 'Failed to load deliveries');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRoute();
  }, [loadRoute]);

  const stops = routeData?.stops ?? [];
  const pendingStops = stops.filter((s) => s.status === 'pending');
  const completedStops = stops.filter((s) => s.status !== 'pending');
  const pickups: RiderPickupItem[] = routeData?.pickups ?? [];

  const startTimeIst =
    routeData?.deliveryWindow?.startTimeIst ?? routeData?.startTimeIst ?? '05:00';
  const lockoutTimeIst =
    routeData?.deliveryWindow?.lockoutTimeIst ?? routeData?.lockoutTime ?? '10:00';
  const nowIstHHMM = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  const isWithinWindow = nowIstHHMM >= startTimeIst && nowIstHHMM <= lockoutTimeIst;

  const handleMoveStop = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pendingStops.length) return;
    const reorderedPending = [...pendingStops];
    const [moved] = reorderedPending.splice(index, 1);
    reorderedPending.splice(target, 0, moved);
    const allIds = [...reorderedPending, ...completedStops].map((s) => s.stopId);

    setReordering(true);
    try {
      await patch(ENDPOINTS.RIDER_STOPS_REORDER, { stopIds: allIds });
      Toast('Stop order updated');
      await loadRoute();
    } catch (err) {
      Toast(extractErrorMessage(err) || 'Failed to reorder stops');
    } finally {
      setReordering(false);
    }
  };

  const handleConfirmBottlePickup = async (stopId: string) => {
    try {
      await post(ENDPOINTS.RIDER_BOTTLE_PICKUP(stopId));
      Toast('Bottle pickup confirmed');
      await loadRoute();
    } catch (err) {
      Toast(extractErrorMessage(err) || 'Failed to confirm bottle pickup');
    }
  };

  const handleConfirmPickupById = async (pickupId: string) => {
    setConfirmingPickupId(pickupId);
    try {
      await post(ENDPOINTS.RIDER_BOTTLE_PICKUP_CONFIRM(pickupId));
      Toast('Bottle pickup confirmed');
      await loadRoute(true);
    } catch (err) {
      Toast(extractErrorMessage(err) || 'Failed to confirm bottle pickup');
    } finally {
      setConfirmingPickupId(null);
    }
  };

  const listToRender: RiderStop[] = subTab === 'pending' ? pendingStops : completedStops;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Deliveries" dark />

      <View style={styles.tabRow}>
        <TouchableOpacity
          onPress={() => setSubTab('pending')}
          style={[styles.subTab, subTab === 'pending' && styles.subTabActive]}
        >
          <Text style={[styles.subTabText, subTab === 'pending' && styles.subTabTextActive]}>
            Pending ({pendingStops.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab('completed')}
          style={[styles.subTab, subTab === 'completed' && styles.subTabActive]}
        >
          <Text style={[styles.subTabText, subTab === 'completed' && styles.subTabTextActive]}>
            Completed ({completedStops.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab('pickup')}
          style={[styles.subTab, subTab === 'pickup' && styles.subTabActive]}
        >
          <Text style={[styles.subTabText, subTab === 'pickup' && styles.subTabTextActive]}>
            Pickup ({pickups.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={DarkTheme.primary} />
        </View>
      ) : error && !routeData ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadRoute()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadRoute(true)} />
          }
        >
          {subTab === 'pickup' ? (
            pickups.length === 0 ? (
              <View style={styles.center}>
                <Text style={styles.emptyText}>No pending bottle pickups.</Text>
              </View>
            ) : (
              pickups.map((p) => (
                <View key={p.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.stopTitle}>
                      Stop #{p.stopSequence} · {p.customerName}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: DarkTheme.warningContainer }]}>
                      <Text style={[styles.statusBadgeText, { color: DarkTheme.onWarningContainer }]}>
                        PENDING PICKUP
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.addressText}>
                    {p.customerAddress ?? '—'}
                    {p.customerPhone ? ` · ${p.customerPhone}` : ''}
                  </Text>
                  <Text style={styles.bottleText}>
                    Bottles to Collect: {p.bottleCount}
                  </Text>
                  {p.notes ? <Text style={styles.addressText}>Notes: {p.notes}</Text> : null}
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      disabled={confirmingPickupId === p.id}
                      onPress={() => handleConfirmPickupById(p.id)}
                      style={[
                        styles.primaryBtn,
                        confirmingPickupId === p.id && { opacity: 0.5 },
                      ]}
                    >
                      <Text style={styles.primaryBtnText}>
                        {confirmingPickupId === p.id ? 'Confirming...' : 'Confirm Pickup'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )
          ) : listToRender.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.emptyText}>
                {subTab === 'pending' ? 'No pending stops.' : 'No completed stops yet.'}
              </Text>
            </View>
          ) : (
            listToRender.map((stop, idx) => {
              const isDelivered = stop.status === 'delivered';
              return (
                <View key={stop.stopId} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.stopTitle}>
                      Stop #{stop.stopSequence ?? stop.order} · {stop.customer?.name ?? 'Customer'}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            stop.status === 'pending'
                              ? DarkTheme.primarySoft
                              : isDelivered
                                ? 'rgba(34,197,94,0.18)'
                                : 'rgba(239,68,68,0.18)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          {
                            color:
                              stop.status === 'pending'
                                ? DarkTheme.primary
                                : isDelivered
                                  ? DarkTheme.success
                                  : DarkTheme.error,
                          },
                        ]}
                      >
                        {stop.status === 'pending'
                          ? 'PENDING'
                          : isDelivered
                            ? 'Delivered'
                            : 'Not Delivered'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.addressText}>{stop.customer?.address ?? '—'}</Text>
                  <Text style={styles.itemsText}>
                    {(stop.items ?? [])
                      .map((i) => `${i.qty}× ${i.productName} (${i.unit})`)
                      .join(' • ')}
                  </Text>

                  {stop.pendingBottleReturn ? (
                    <Text style={styles.bottleText}>
                      Collect Empty Bottles: {stop.pendingBottleReturn.bottleCount}
                    </Text>
                  ) : null}

                  <View style={styles.actionsRow}>
                    {subTab === 'pending' ? (
                      <>
                        <TouchableOpacity
                          disabled={idx === 0 || reordering}
                          onPress={() => handleMoveStop(idx, -1)}
                          style={[styles.smallBtn, idx === 0 && { opacity: 0.4 }]}
                        >
                          <Text style={styles.smallBtnText}>Move Up</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          disabled={idx === pendingStops.length - 1 || reordering}
                          onPress={() => handleMoveStop(idx, 1)}
                          style={[
                            styles.smallBtn,
                            idx === pendingStops.length - 1 && { opacity: 0.4 },
                          ]}
                        >
                          <Text style={styles.smallBtnText}>Move Down</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <TouchableOpacity
                        onPress={() => setSelectedStop(stop)}
                        style={styles.smallBtn}
                      >
                        <Text style={styles.smallBtnText}>View Details</Text>
                      </TouchableOpacity>
                    )}

                    {stop.pendingBottleReturn ? (
                      <TouchableOpacity
                        onPress={() => handleConfirmBottlePickup(stop.stopId)}
                        style={[styles.smallBtn, { backgroundColor: DarkTheme.warningContainer }]}
                      >
                        <Text style={[styles.smallBtnText, { color: DarkTheme.onWarningContainer }]}>
                          Pickup Bottles
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {subTab === 'pending' ? (
                      <TouchableOpacity
                        disabled={!isWithinWindow}
                        onPress={() => navigation.navigate('StopDetails', { stopId: stop.stopId })}
                        style={[styles.primaryBtn, !isWithinWindow && { opacity: 0.45 }]}
                      >
                        <Text style={styles.primaryBtnText}>
                          {isWithinWindow ? 'Deliver' : 'Locked'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <Modal
        visible={Boolean(selectedStop)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedStop(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                Stop #{selectedStop?.stopSequence ?? selectedStop?.order ?? ''} Details
              </Text>
              <TouchableOpacity onPress={() => setSelectedStop(null)}>
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: VS(8) }}>
              <Text style={styles.stopTitle}>
                {selectedStop?.customer?.name ?? 'Customer'}
              </Text>
              <Text style={styles.addressText}>
                {selectedStop?.customer?.address ?? '—'}
                {selectedStop?.customer?.phone ? ` · ${selectedStop.customer.phone}` : ''}
              </Text>
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color:
                      selectedStop?.status === 'delivered'
                        ? DarkTheme.success
                        : DarkTheme.error,
                  },
                ]}
              >
                Status: {selectedStop?.status === 'delivered' ? 'Delivered' : 'Not Delivered'}
              </Text>
              {selectedStop?.deliveredAt ? (
                <Text style={styles.addressText}>
                  Timestamp: {new Date(selectedStop.deliveredAt).toLocaleString('en-IN')}
                </Text>
              ) : null}
              <Text style={styles.itemsText}>
                Items:{' '}
                {(selectedStop?.items ?? [])
                  .map((i) => `${i.qty}× ${i.productName} (${i.unit})`)
                  .join(', ') || '—'}
              </Text>
              {selectedStop?.reason || selectedStop?.notDeliveredReason || selectedStop?.notes ? (
                <Text style={styles.addressText}>
                  Reason / Notes:{' '}
                  {selectedStop?.reason ??
                    selectedStop?.notDeliveredReason ??
                    selectedStop?.notes}
                </Text>
              ) : null}
              {selectedStop?.proofOfDeliveryUrl ? (
                <Image
                  source={{ uri: selectedStop.proofOfDeliveryUrl }}
                  style={styles.podImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.noPhotoBox}>
                  <Text style={styles.emptyText}>No photo uploaded</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  tabRow: { flexDirection: 'row', padding: HS(16), gap: HS(10) },
  subTab: {
    flex: 1,
    paddingVertical: VS(10),
    borderRadius: MS(10),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    backgroundColor: DarkTheme.surface,
    alignItems: 'center',
  },
  subTabActive: { backgroundColor: DarkTheme.primary, borderColor: DarkTheme.primary },
  subTabText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: DarkTheme.onSurface },
  subTabTextActive: { color: DarkTheme.onPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: HS(24) },
  errorText: { fontFamily: Fonts.medium, fontSize: MS(14), color: DarkTheme.error, marginBottom: VS(10) },
  retryBtn: { backgroundColor: DarkTheme.primary, paddingHorizontal: HS(16), paddingVertical: VS(8), borderRadius: MS(8) },
  retryText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: DarkTheme.onPrimary },
  emptyText: { fontFamily: Fonts.medium, fontSize: MS(14), color: DarkTheme.outline },
  content: { paddingHorizontal: HS(16), paddingBottom: VS(24), gap: VS(12) },
  card: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: HS(14),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    gap: VS(6),
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stopTitle: { fontFamily: Fonts.bold, fontSize: MS(14), color: DarkTheme.onSurface, flex: 1 },
  statusText: { fontFamily: Fonts.semiBold, fontSize: MS(11), color: DarkTheme.primary },
  addressText: { fontFamily: Fonts.regular, fontSize: MS(12), color: DarkTheme.outline },
  itemsText: { fontFamily: Fonts.medium, fontSize: MS(13), color: DarkTheme.onSurface },
  bottleText: { fontFamily: Fonts.semiBold, fontSize: MS(12), color: DarkTheme.warning },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: HS(8), marginTop: VS(4) },
  smallBtn: {
    paddingHorizontal: HS(10),
    paddingVertical: VS(6),
    borderRadius: MS(8),
    backgroundColor: DarkTheme.surfaceVariant,
  },
  smallBtnText: { fontFamily: Fonts.semiBold, fontSize: MS(12), color: DarkTheme.onSurface },
  primaryBtn: {
    paddingHorizontal: HS(14),
    paddingVertical: VS(6),
    borderRadius: MS(8),
    backgroundColor: DarkTheme.primary,
    marginLeft: 'auto',
  },
  primaryBtnText: { fontFamily: Fonts.semiBold, fontSize: MS(12), color: DarkTheme.onPrimary },
  statusBadge: { paddingHorizontal: HS(8), paddingVertical: VS(3), borderRadius: MS(999) },
  statusBadgeText: { fontFamily: Fonts.semiBold, fontSize: MS(11) },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: DarkTheme.surface,
    borderTopLeftRadius: MS(16),
    borderTopRightRadius: MS(16),
    padding: HS(16),
    maxHeight: '80%',
    gap: VS(10),
  },
  modalTitle: { fontFamily: Fonts.bold, fontSize: MS(16), color: DarkTheme.onSurface },
  closeText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: DarkTheme.primary },
  podImage: { width: '100%', height: VS(200), borderRadius: MS(10), marginTop: VS(6) },
  noPhotoBox: {
    padding: VS(20),
    borderRadius: MS(10),
    backgroundColor: DarkTheme.surfaceVariant,
    alignItems: 'center',
  },
});

export default RiderDelivery;
