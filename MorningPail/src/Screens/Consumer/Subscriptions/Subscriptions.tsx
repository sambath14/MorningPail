import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { RootStackParamList, Subscription } from '../../Utils/Types';

const UPCOMING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const Subscriptions: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await get<Subscription[] | { items?: Subscription[] }>(
        ENDPOINTS.SUBSCRIPTIONS,
      );
      const list = Array.isArray(data) ? data : data?.items ?? [];
      setSubscriptions(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Subscriptions" showConsumerActions />
        <Loader message="Loading subscriptions..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Subscriptions" showConsumerActions />

      {error ? (
        <ErrorState message={error} onRetry={loadSubscriptions} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* 7-Day Calendar Strip */}
          <View style={styles.calendarCard}>
            <Text style={styles.cardTitle}>This Week’s Delivery Calendar</Text>
            <View style={styles.daysRow}>
              {UPCOMING_DAYS.map((day, idx) => (
                <View
                  key={day}
                  style={[styles.dayBox, idx === 0 && styles.dayBoxActive]}
                >
                  <Text
                    style={[styles.dayText, idx === 0 && styles.dayTextActive]}
                  >
                    {day}
                  </Text>
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor:
                          idx === 2 ? LightTheme.warning : LightTheme.success,
                      },
                    ]}
                  />
                </View>
              ))}
            </View>
          </View>

          {subscriptions.length === 0 ? (
            <EmptyState
              title="No active subscriptions"
              subtitle="Subscribe to daily milk or paneer from Home."
            />
          ) : (
            subscriptions.map(sub => {
              const status = sub?.status ?? 'active';
              return (
                <TouchableOpacity
                  key={String(sub?.id ?? Math.random())}
                  activeOpacity={0.85}
                  style={styles.subCard}
                  onPress={() =>
                    sub?.id &&
                    navigation.navigate('SubscriptionDetails', {
                      subscriptionId: String(sub.id),
                    })
                  }
                >
                  <View style={styles.subTop}>
                    <View>
                      <Text style={styles.subName}>
                        {sub?.productName ?? 'Subscription'}
                      </Text>
                      <Text style={styles.subMeta}>
                        {sub?.quantity ?? 1} × {sub?.unit ?? ''} •{' '}
                        {sub?.frequency ?? 'daily'} ({sub?.duration ?? 'plan'})
                      </Text>
                    </View>
                    <StatusBadge
                      label={status.toUpperCase()}
                      variant={status === 'active' ? 'success' : 'warning'}
                    />
                  </View>
                  <View style={styles.subBottom}>
                    <Text style={styles.nextDate}>
                      Next: {sub?.nextDeliveryDate ?? 'Tomorrow'}
                    </Text>
                    <Text style={styles.manageText}>Manage →</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  calendarCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(16),
  },
  cardTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
    marginBottom: VS(12),
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayBox: {
    alignItems: 'center',
    paddingVertical: VS(8),
    paddingHorizontal: HS(8),
    borderRadius: MS(10),
  },
  dayBoxActive: {
    backgroundColor: LightTheme.primarySoft,
  },
  dayText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  dayTextActive: {
    color: LightTheme.primary,
    fontWeight: '700',
  },
  dot: {
    width: MS(6),
    height: MS(6),
    borderRadius: MS(3),
    marginTop: VS(6),
  },
  subCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(12),
  },
  subTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  subName: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  subMeta: {
    marginTop: VS(3),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
  subBottom: {
    marginTop: VS(12),
    paddingTop: VS(10),
    borderTopWidth: 1,
    borderTopColor: LightTheme.outlineVariant,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  nextDate: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  manageText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    fontWeight: '600',
    color: LightTheme.primary,
  },
});

export default Subscriptions;
