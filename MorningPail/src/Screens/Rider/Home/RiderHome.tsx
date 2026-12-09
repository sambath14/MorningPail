import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { RiderRouteResponse } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

const RiderHome: React.FC = () => {
  const [routeData, setRouteData] = useState<RiderRouteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await get<RiderRouteResponse>(ENDPOINTS.RIDER_ROUTE);
      setRouteData(data);
    } catch (err) {
      setError(extractErrorMessage(err) || 'Failed to load rider summary');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stops = routeData?.stops ?? [];
  const summary = routeData?.overallSummary ?? {
    total: stops.length,
    delivered: stops.filter((s) => s.status === 'delivered').length,
    notDelivered: stops.filter((s) => s.status === 'not_delivered' || s.status === 'skipped').length,
    pending: stops.filter((s) => s.status === 'pending').length,
  };

  const startTimeIst =
    routeData?.deliveryWindow?.startTimeIst ?? routeData?.startTimeIst ?? '05:00';
  const lockoutTimeIst =
    routeData?.deliveryWindow?.lockoutTimeIst ?? routeData?.lockoutTime ?? '10:00';
  const remainingMinutes = routeData?.deliveryWindow?.remainingMinutes ?? 0;
  const isBeforeStart = routeData?.deliveryWindow?.isBeforeStart ?? false;
  const isAfterLockout = routeData?.deliveryWindow?.isAfterLockout ?? false;

  const hrs = Math.floor(remainingMinutes / 60);
  const mins = remainingMinutes % 60;
  const timeLeftLabel = isAfterLockout
    ? 'Lockout window closed'
    : isBeforeStart
      ? `Starts at ${startTimeIst} IST`
      : `${hrs}h ${mins}m remaining`;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Rider Home" dark />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={DarkTheme.primary} />
        </View>
      ) : error && !routeData ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadData()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} />
          }
        >
          <Text style={styles.sectionTitle}>Overall Report ({routeData?.date ?? 'Today'})</Text>
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiValue}>{summary.total}</Text>
              <Text style={styles.kpiLabel}>Total</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiValue, { color: DarkTheme.success }]}>
                {summary.delivered}
              </Text>
              <Text style={styles.kpiLabel}>Delivered</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiValue, { color: DarkTheme.error }]}>
                {summary.notDelivered}
              </Text>
              <Text style={styles.kpiLabel}>Not Delivered</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiValue, { color: DarkTheme.warning }]}>
                {summary.pending}
              </Text>
              <Text style={styles.kpiLabel}>Pending</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiValue, { color: DarkTheme.primary }]}>
                {summary.pendingBottlePickups ?? (routeData?.pickups?.length ?? 0)}
              </Text>
              <Text style={styles.kpiLabel}>
                Pickup Bottles ({summary.pickedUpBottlesToday ?? 0} today)
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery Time Window (IST)</Text>
            <Text style={styles.windowText}>
              From {startTimeIst} IST → To {lockoutTimeIst} IST
            </Text>
            <Text
              style={[
                styles.timeLeftText,
                { color: isAfterLockout ? DarkTheme.error : DarkTheme.primary },
              ]}
            >
              {timeLeftLabel}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Products to Take (Load Summary)</Text>
            {(routeData?.loadSummary ?? []).length === 0 ? (
              <Text style={styles.emptyText}>No products scheduled for today.</Text>
            ) : (
              (routeData?.loadSummary ?? []).map((item, idx) => (
                <View key={`${item.productName}-${idx}`} style={styles.loadRow}>
                  <Text style={styles.loadName}>
                    {item.productName} ({item.unit})
                  </Text>
                  <Text style={styles.loadQty}>
                    {item.totalCount ?? item.totalQty}
                  </Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: HS(24) },
  errorText: { fontFamily: Fonts.medium, fontSize: MS(14), color: DarkTheme.error, marginBottom: VS(10) },
  retryBtn: { backgroundColor: DarkTheme.primary, paddingHorizontal: HS(16), paddingVertical: VS(8), borderRadius: MS(8) },
  retryText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: DarkTheme.onPrimary },
  content: { padding: HS(16), gap: VS(14) },
  sectionTitle: { fontFamily: Fonts.bold, fontSize: MS(15), color: DarkTheme.onSurface },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: HS(10) },
  kpiCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: HS(14),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
  },
  kpiValue: { fontFamily: Fonts.bold, fontSize: MS(22), color: DarkTheme.onSurface },
  kpiLabel: { fontFamily: Fonts.medium, fontSize: MS(12), color: DarkTheme.outline, marginTop: VS(2) },
  card: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: HS(14),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    gap: VS(6),
  },
  cardTitle: { fontFamily: Fonts.bold, fontSize: MS(14), color: DarkTheme.onSurface },
  windowText: { fontFamily: Fonts.medium, fontSize: MS(13), color: DarkTheme.onSurfaceVariant },
  timeLeftText: { fontFamily: Fonts.bold, fontSize: MS(14) },
  emptyText: { fontFamily: Fonts.regular, fontSize: MS(13), color: DarkTheme.outline },
  loadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: VS(4),
    borderBottomWidth: 1,
    borderBottomColor: DarkTheme.outlineVariant,
  },
  loadName: { fontFamily: Fonts.medium, fontSize: MS(13), color: DarkTheme.onSurface },
  loadQty: { fontFamily: Fonts.bold, fontSize: MS(14), color: DarkTheme.primary },
});

export default RiderHome;
