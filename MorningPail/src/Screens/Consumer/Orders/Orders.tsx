import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { get } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

export interface CustomerOrderItem {
  id: string;
  orderNumber?: string;
  deliveryDate: string;
  isSubscription?: boolean;
  subscriptionId?: string | null;
  status: 'upcoming' | 'delivered' | 'cancelled' | 'subscription' | string;
  totalAmountPaise: number;
  items: Array<{
    productId: string;
    productName?: string;
    name?: string;
    unit: string;
    quantity: number;
    pricePaise?: number;
  }>;
}

const FILTERS = ['All', 'Upcoming', 'Subscription', 'Delivered', 'Cancelled'] as const;

const STATUS_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  subscription: { label: 'Subscription', bg: '#E0F2FE', color: '#0369A1' },
  delivered: { label: 'Delivered', bg: '#DCFCE7', color: '#15803D' },
  cancelled: { label: 'Cancelled', bg: '#FEE2E2', color: '#B91C1C' },
  upcoming: { label: 'Upcoming', bg: '#FEF3C7', color: '#B45309' },
};

const Orders: React.FC = () => {
  const [orders, setOrders] = useState<CustomerOrderItem[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await get<CustomerOrderItem[]>(ENDPOINTS.CUSTOMER_ORDERS);
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setError('Unable to load orders.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filtered = (orders ?? []).filter((o) => {
    if (filter === 'All') return true;
    if (filter === 'Subscription') {
      return o.isSubscription === true || o.status === 'subscription';
    }
    return o.status === filter.toLowerCase();
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Orders" />

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.chip, filter === f && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={LightTheme.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadOrders()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadOrders(true)} />
          }
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>No orders found.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const key =
              item.isSubscription || item.status === 'subscription'
                ? 'subscription'
                : item.status;
            const badge = STATUS_BADGE[key] ?? STATUS_BADGE.upcoming;
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.orderNum}>
                    {item.orderNumber ?? `ORD-${item.id.slice(0, 8).toUpperCase()}`}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.color }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>
                <Text style={styles.dateText}>Delivery: {item.deliveryDate}</Text>
                {(item.items ?? []).map((it, idx) => (
                  <Text key={`${it.productId}-${idx}`} style={styles.itemText}>
                    • {it.productName ?? it.name ?? 'Item'} ({it.unit}) × {it.quantity}
                  </Text>
                ))}
                <Text style={styles.amountText}>
                  Total: ₹{Math.round((item.totalAmountPaise ?? 0) / 100)}
                </Text>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: LightTheme.background },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HS(8),
    paddingHorizontal: HS(16),
    paddingVertical: VS(10),
  },
  chip: {
    paddingHorizontal: HS(12),
    paddingVertical: VS(6),
    borderRadius: MS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    backgroundColor: LightTheme.surface,
  },
  chipActive: {
    backgroundColor: LightTheme.primary,
    borderColor: LightTheme.primary,
  },
  chipText: { fontFamily: Fonts.medium, fontSize: MS(12), color: LightTheme.onSurface },
  chipTextActive: { color: LightTheme.onPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: HS(24) },
  errorText: { fontFamily: Fonts.medium, fontSize: MS(14), color: LightTheme.error, marginBottom: VS(10) },
  retryBtn: {
    paddingHorizontal: HS(16),
    paddingVertical: VS(8),
    borderRadius: MS(8),
    backgroundColor: LightTheme.primary,
  },
  retryText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: LightTheme.onPrimary },
  emptyText: { fontFamily: Fonts.medium, fontSize: MS(14), color: LightTheme.outline },
  listContent: { padding: HS(16), gap: VS(12) },
  card: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(12),
    padding: HS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: VS(6),
  },
  orderNum: { fontFamily: Fonts.bold, fontSize: MS(14), color: LightTheme.onSurface },
  badge: { paddingHorizontal: HS(10), paddingVertical: VS(3), borderRadius: MS(12) },
  badgeText: { fontFamily: Fonts.semiBold, fontSize: MS(11) },
  dateText: { fontFamily: Fonts.regular, fontSize: MS(12), color: LightTheme.outline, marginBottom: VS(6) },
  itemText: { fontFamily: Fonts.regular, fontSize: MS(13), color: LightTheme.onSurface, marginBottom: VS(2) },
  amountText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: LightTheme.onSurface, marginTop: VS(6) },
});

export default Orders;
