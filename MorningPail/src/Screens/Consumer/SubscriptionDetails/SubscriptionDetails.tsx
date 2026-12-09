import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { del, extractErrorMessage, patch } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import Header from '../../../Components/Header/Header';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const SCHEDULE_14_DAYS = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(Date.now() + i * 86400000);
  return {
    date: d.toISOString().slice(0, 10),
    label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
    status: i === 2 ? 'Skipped' : 'Scheduled',
  };
});

const SubscriptionDetails: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<RouteProp<RootStackParamList, 'SubscriptionDetails'>>();
  const subscriptionId = route.params?.subscriptionId ?? '';

  const [quantity, setQuantity] = useState(2);
  const [status, setStatus] = useState<'active' | 'paused' | 'cancelled'>(
    'active',
  );
  const [cancelModal, setCancelModal] = useState(false);

  const handleQtyChange = async (nextQty: number) => {
    const safeQty = Math.max(1, nextQty);
    const prevQty = quantity;
    setQuantity(safeQty);
    try {
      await patch(`${ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}`, {
        quantity: safeQty,
      });
      Toast(`Quantity updated to ${safeQty}`);
    } catch (err) {
      setQuantity(prevQty);
      Alert.alert('Update failed', extractErrorMessage(err));
    }
  };

  const handleCancelSubscription = async () => {
    setCancelModal(false);
    try {
      await del(`${ENDPOINTS.SUBSCRIPTIONS}/${subscriptionId}`);
      setStatus('cancelled');
      Toast('Subscription cancelled');
    } catch (err) {
      Alert.alert('Cancel failed', extractErrorMessage(err));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Subscription Details" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>A2 Desi Cow Milk (500 ml)</Text>
            <StatusBadge
              label={status.toUpperCase()}
              variant={status === 'active' ? 'success' : 'error'}
            />
          </View>
          <Text style={styles.meta}>Daily • ₹42 / unit • 1 month plan</Text>

          <View style={styles.qtyRow}>
            <Text style={styles.label}>Daily Quantity</Text>
            <View style={styles.qtyControls}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => handleQtyChange(quantity - 1)}
              >
                <Text style={styles.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyVal}>{quantity}</Text>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => handleQtyChange(quantity + 1)}
              >
                <Text style={styles.qtyBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <CommonButton
            title="Skip or Pause Dates"
            variant="outline"
            onPress={() =>
              navigation.navigate('SkipPause', { subscriptionId })
            }
            style={styles.actionBtn}
          />
        </View>

        <Text style={styles.sectionTitle}>14-Day Schedule</Text>
        <View style={styles.scheduleGrid}>
          {SCHEDULE_14_DAYS.map(day => (
            <View key={day.date} style={styles.dayChip}>
              <Text style={styles.dayLabel}>{day.label}</Text>
              <Text
                style={[
                  styles.dayStatus,
                  {
                    color:
                      day.status === 'Skipped'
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

        {status !== 'cancelled' ? (
          <CommonButton
            title="Cancel Subscription"
            variant="danger"
            onPress={() => setCancelModal(true)}
            style={styles.cancelBtn}
          />
        ) : null}
      </ScrollView>

      <ConfirmModal
        visible={cancelModal}
        title="Cancel Subscription?"
        message="Future deliveries for this plan will stop immediately."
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
  qtyRow: {
    marginTop: VS(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(12),
  },
  qtyBtn: {
    width: MS(32),
    height: MS(32),
    borderRadius: MS(8),
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: MS(18),
    fontWeight: '700',
    color: LightTheme.primary,
  },
  qtyVal: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    color: LightTheme.onSurface,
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
