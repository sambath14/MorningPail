import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { CalendarResponse, Subscription } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const Subscriptions: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [subscriptions, setSubscriptions] = useState<Subscription[] | null>(
    null,
  );
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const loadSubscriptions = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    const month = new Date().toISOString().slice(0, 7);
    try {
      const [subsRes, calRes] = await Promise.allSettled([
        get<Subscription[]>(ENDPOINTS.CUSTOMER_SUBSCRIPTIONS),
        get<CalendarResponse>(ENDPOINTS.CUSTOMER_CALENDAR(month)),
      ]);

      if (!isMountedRef.current) {
        return;
      }

      if (subsRes.status === 'rejected') {
        setError(extractErrorMessage(subsRes.reason));
      } else {
        setSubscriptions(Array.isArray(subsRes.value) ? subsRes.value : []);
      }

      if (calRes.status === 'fulfilled') {
        setCalendar(calRes.value ?? null);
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
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadSubscriptions();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadSubscriptions]);

  if (loading && subscriptions === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Subscriptions" showConsumerActions />
        <Loader message="Loading subscriptions..." />
      </SafeAreaView>
    );
  }

  const list = subscriptions ?? [];
  const calendarDays = (calendar?.days ?? []).slice(0, 7);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Subscriptions" showConsumerActions />

      {error ? (
        <ErrorState message={error} onRetry={loadSubscriptions} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {calendarDays.length > 0 ? (
            <View style={styles.calendarCard}>
              <Text style={styles.cardTitle}>Delivery Calendar</Text>
              <View style={styles.daysRow}>
                {calendarDays.map((day, idx) => (
                  <View
                    key={day.date}
                    style={[styles.dayBox, idx === 0 && styles.dayBoxActive]}
                  >
                    <Text
                      style={[styles.dayText, idx === 0 && styles.dayTextActive]}
                    >
                      {day.date.slice(8, 10)}
                    </Text>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor:
                            day.status === 'skipped' || day.status === 'paused'
                              ? LightTheme.warning
                              : LightTheme.success,
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {list.length === 0 ? (
            <EmptyState
              title="No active subscriptions"
              subtitle="Subscribe to daily milk or paneer from Home."
            />
          ) : (
            list.map(sub => {
              const status = sub.status ?? 'active';
              return (
                <TouchableOpacity
                  key={sub.id}
                  activeOpacity={0.85}
                  style={styles.subCard}
                  onPress={() =>
                    navigation.navigate('SubscriptionDetails', {
                      subscriptionId: sub.id,
                    })
                  }
                >
                  <View style={styles.subTop}>
                    <View>
                      <Text style={styles.subName}>{sub.productName}</Text>
                      <Text style={styles.subMeta}>
                        {sub.quantity} × {sub.productUnit} • {sub.frequency} (
                        {sub.planDays}d)
                      </Text>
                    </View>
                    <StatusBadge
                      label={status.toUpperCase()}
                      variant={status === 'active' ? 'success' : 'warning'}
                    />
                  </View>
                  <View style={styles.subBottom}>
                    <Text style={styles.nextDate}>
                      Ends: {sub.endDate}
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
