import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  RouteProp,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, get, post } from '../../../ApiClient/ApiClient';
import { Subscription } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { formatRupeesFromPaise } from '../../Utils/Pricing';
import { RootStackParamList } from '../../Utils/Types';

const SubscriptionDetails: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<RouteProp<RootStackParamList, 'SubscriptionDetails'>>();
  const subscriptionId = route.params?.subscriptionId ?? '';

  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelModal, setCancelModal] = useState(false);
  const isMountedRef = useRef(true);

  const loadSubscription = useCallback(async () => {
    if (!subscriptionId) {
      if (isMountedRef.current) {
        setError('Missing subscription ID');
        setLoading(false);
      }
      return;
    }
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await get<Subscription>(
        ENDPOINTS.CUSTOMER_SUBSCRIPTION_BY_ID(subscriptionId),
      );
      if (isMountedRef.current) {
        setSubscription(data);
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
  }, [subscriptionId]);

  useEffect(() => {
    isMountedRef.current = true;
    loadSubscription();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadSubscription]);

  const handleCancelSubscription = async () => {
    setCancelModal(false);
    try {
      await post(ENDPOINTS.CUSTOMER_SUBSCRIPTION_CANCEL(subscriptionId));
      Toast('Subscription cancelled');
      await loadSubscription();
    } catch (err) {
      Alert.alert('Cancel failed', extractErrorMessage(err));
    }
  };

  if (loading && subscription === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Subscription Details" showBack />
        <Loader message="Loading subscription..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Subscription Details" showBack />

      {error || !subscription ? (
        <ErrorState
          message={error ?? 'Subscription not found'}
          onRetry={loadSubscription}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>
                {subscription.productName} ({subscription.productUnit})
              </Text>
              <StatusBadge
                label={subscription.status.toUpperCase()}
                variant={
                  subscription.status === 'active' ? 'success' : 'warning'
                }
              />
            </View>
            <Text style={styles.meta}>
              {subscription.frequency} •{' '}
              {formatRupeesFromPaise(subscription.pricePerDeliveryPaise)} /
              delivery • {subscription.planDays}d plan
            </Text>
            <Text style={styles.meta}>
              Quantity: {subscription.quantity} • Total:{' '}
              {formatRupeesFromPaise(subscription.totalAmountPaise)}
            </Text>

            <CommonButton
              title="Skip or Pause Dates"
              variant="outline"
              onPress={() =>
                navigation.navigate('SkipPause', { subscriptionId })
              }
              style={styles.actionBtn}
            />
          </View>

          {Array.isArray(subscription.nextDays) &&
          subscription.nextDays.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>14-Day Schedule</Text>
              <View style={styles.scheduleGrid}>
                {subscription.nextDays.map(day => (
                  <View key={day.date} style={styles.dayChip}>
                    <Text style={styles.dayLabel}>{day.date.slice(5)}</Text>
                    <Text
                      style={[
                        styles.dayStatus,
                        {
                          color:
                            day.status === 'skipped' || day.status === 'paused'
                              ? LightTheme.warning
                              : LightTheme.success,
                        },
                      ]}
                    >
                      {day.status}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {subscription.status !== 'cancelled' ? (
            <CommonButton
              title="Cancel Subscription"
              variant="danger"
              onPress={() => setCancelModal(true)}
              style={styles.cancelBtn}
            />
          ) : null}
        </ScrollView>
      )}

      <ConfirmModal
        visible={cancelModal}
        title="Cancel Subscription?"
        message="Future deliveries for this plan will stop according to the cutoff."
        confirmLabel="Yes, Cancel"
        danger
        onConfirm={handleCancelSubscription}
        onCancel={() => setCancelModal(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  card: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(18),
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(17),
    fontWeight: '700',
    color: LightTheme.onSurface,
    flex: 1,
    marginRight: HS(8),
  },
  meta: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
  actionBtn: {
    marginTop: VS(16),
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onBackground,
    marginBottom: VS(10),
  },
  scheduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HS(8),
  },
  dayChip: {
    width: '31%',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(10),
    padding: MS(10),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  dayLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.onSurface,
  },
  dayStatus: {
    marginTop: VS(3),
    fontFamily: Fonts.medium,
    fontSize: MS(11),
  },
  cancelBtn: {
    marginTop: VS(24),
  },
});

export default SubscriptionDetails;
