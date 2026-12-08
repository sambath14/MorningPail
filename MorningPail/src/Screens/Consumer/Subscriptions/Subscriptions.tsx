import React, { useEffect, useState } from 'react';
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
import { get } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import Header from '../../../Components/Header/Header';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { RootStackParamList, Subscription } from '../../Utils/Types';

const MOCK_SUBSCRIPTIONS: Subscription[] = [
  {
    id: 'sub_1',
    productId: 'prod_1',
    productName: 'A2 Desi Cow Milk',
    unit: '500 ml',
    pricePerUnit: 42,
    quantity: 2,
    frequency: 'Daily',
    duration: '1 month',
    status: 'active',
    nextDeliveryDate: 'Tomorrow, 6:15 AM',
    skippedDates: [],
  },
  {
    id: 'sub_2',
    productId: 'prod_3',
    productName: 'Malai Paneer',
    unit: '200 g',
    pricePerUnit: 95,
    quantity: 1,
    frequency: 'Alternate',
    duration: '2 weeks',
    status: 'paused',
    nextDeliveryDate: 'Paused until Mon',
    skippedDates: [],
  },
];

const UPCOMING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const Subscriptions: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [subscriptions, setSubscriptions] =
    useState<Subscription[]>(MOCK_SUBSCRIPTIONS);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await get<Subscription[]>(ENDPOINTS.SUBSCRIPTIONS);
        if (Array.isArray(data) && data.length > 0) {
          setSubscriptions(data);
        }
      } catch {
        // Keep mock subscriptions
      }
    };
    load();
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Subscriptions" showConsumerActions />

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
          subscriptions.map(sub => (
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
                    {sub.quantity} × {sub.unit} • {sub.frequency} ({sub.duration})
                  </Text>
                </View>
                <StatusBadge
                  label={sub.status.toUpperCase()}
                  variant={sub.status === 'active' ? 'success' : 'warning'}
                />
              </View>
              <View style={styles.subBottom}>
                <Text style={styles.nextDate}>
                  Next: {sub.nextDeliveryDate}
                </Text>
                <Text style={styles.manageText}>Manage →</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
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
