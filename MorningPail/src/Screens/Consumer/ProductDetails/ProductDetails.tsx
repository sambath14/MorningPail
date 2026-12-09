import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDispatch } from 'react-redux';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import { addToCart } from '../../../Hooks/Redux/Cart';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import {
  calculateLineTotalPaise,
  countDeliveries,
  formatRupeesFromPaise,
  PlanFrequency,
} from '../../Utils/Pricing';
import { RootStackParamList, SubscriptionDuration } from '../../Utils/Types';

const FREQ_LABELS: Record<PlanFrequency, string> = {
  daily: 'Daily',
  alternate: 'Alternate days',
  weekdays: 'Chosen weekdays',
};

const WEEKDAY_CHIPS = [
  { id: 1, label: 'M' },
  { id: 2, label: 'T' },
  { id: 3, label: 'W' },
  { id: 4, label: 'T' },
  { id: 5, label: 'F' },
  { id: 6, label: 'S' },
  { id: 7, label: 'S' },
];

const formatPlanDaysLabel = (days: number): string => {
  if (days === 7) {
    return '1 week';
  }
  if (days === 14) {
    return '2 weeks';
  }
  if (days === 28) {
    return '4 weeks';
  }
  return `${days} days`;
};

const toDurationLabel = (days: number): SubscriptionDuration => {
  if (days === 7) {
    return '1 week';
  }
  if (days === 14) {
    return '2 weeks';
  }
  return '1 month';
};

const ProductDetails: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ProductDetails'>>();
  const dispatch = useDispatch();
  const product = route.params?.product;

  const allowOneTime = product?.allowOneTime !== false;
  const allowSubscription =
    product?.allowSubscription !== undefined
      ? product.allowSubscription
      : Boolean(product?.subscribable);

  const availableFrequencies: PlanFrequency[] = useMemo(() => {
    if (
      product?.subscriptionFrequencies &&
      product.subscriptionFrequencies.length > 0
    ) {
      return product.subscriptionFrequencies;
    }
    return allowSubscription ? ['daily', 'alternate'] : [];
  }, [allowSubscription, product?.subscriptionFrequencies]);

  const availablePlanDays: number[] = useMemo(() => {
    if (
      product?.subscriptionPlanDays &&
      product.subscriptionPlanDays.length > 0
    ) {
      return product.subscriptionPlanDays;
    }
    return allowSubscription ? [7, 14, 28] : [];
  }, [allowSubscription, product?.subscriptionPlanDays]);

  const [orderType, setOrderType] = useState<'once' | 'subscribe'>(
    allowSubscription ? 'subscribe' : 'once',
  );
  const [frequency, setFrequency] = useState<PlanFrequency>(
    availableFrequencies[0] ?? 'daily',
  );
  const [planDays, setPlanDays] = useState<number>(
    availablePlanDays[availablePlanDays.length - 1] ?? 28,
  );
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [quantity, setQuantity] = useState(1);

  if (!product) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Product Details" showBack />
        <ErrorState
          message="Product details could not be loaded."
          onRetry={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  const unitPricePaise = product.pricePaise ?? (product.price ?? 0) * 100;
  const deliveries =
    orderType === 'subscribe'
      ? countDeliveries(frequency, planDays, weekdays)
      : 1;
  const lineTotalPaise = calculateLineTotalPaise(
    unitPricePaise,
    quantity,
    deliveries,
  );

  const toggleWeekday = (dayId: number) => {
    setWeekdays(prev => {
      if (prev.includes(dayId)) {
        return prev.length > 1 ? prev.filter(d => d !== dayId) : prev;
      }
      return [...prev, dayId].sort((a, b) => a - b);
    });
  };

  const handleAddToCart = () => {
    if (orderType === 'subscribe' && frequency === 'weekdays' && weekdays.length === 0) {
      Toast('Choose at least one weekday');
      return;
    }

    dispatch(
      addToCart({
        id: `${product.id}_${orderType}_${frequency}_${planDays}_${Date.now()}`,
        product,
        quantity,
        orderType,
        frequency: orderType === 'subscribe' ? frequency : undefined,
        duration:
          orderType === 'subscribe' ? toDurationLabel(planDays) : undefined,
        planDays: orderType === 'subscribe' ? planDays : undefined,
        weekdays:
          orderType === 'subscribe' && frequency === 'weekdays'
            ? weekdays
            : undefined,
      }),
    );
    Toast('Added to cart');
    navigation.navigate('Cart');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Product Details" showBack showConsumerActions />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Icon
            name="cup-water"
            size={MS(64)}
            color={LightTheme.primaryContainer}
          />
        </View>

        <Text style={styles.category}>{product.category}</Text>
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.unit}>{product.unit}</Text>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatRupeesFromPaise(unitPricePaise)}</Text>
          {product.mrp && product.mrp > product.price ? (
            <Text style={styles.mrp}>₹{product.mrp}</Text>
          ) : null}
        </View>

        {product.description ? (
          <Text style={styles.desc}>{product.description}</Text>
        ) : null}

        {/* Buy once | Subscribe tabs (or One-time purchase only) */}
        <View style={styles.section}>
          {allowSubscription && allowOneTime ? (
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  orderType === 'once' && styles.toggleBtnActive,
                ]}
                onPress={() => setOrderType('once')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    orderType === 'once' && styles.toggleTextActive,
                  ]}
                >
                  Buy once
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  orderType === 'subscribe' && styles.toggleBtnActive,
                ]}
                onPress={() => setOrderType('subscribe')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    orderType === 'subscribe' && styles.toggleTextActive,
                  ]}
                >
                  Subscribe
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.onlyLabel}>
              {allowSubscription ? 'Subscription plan' : 'One-time purchase only'}
            </Text>
          )}

          {orderType === 'subscribe' && allowSubscription ? (
            <>
              <Text style={styles.subLabel}>How often?</Text>
              <View style={styles.chipRow}>
                {availableFrequencies.map(freq => (
                  <TouchableOpacity
                    key={freq}
                    style={[
                      styles.chip,
                      frequency === freq && styles.chipActive,
                    ]}
                    onPress={() => setFrequency(freq)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        frequency === freq && styles.chipTextActive,
                      ]}
                    >
                      {FREQ_LABELS[freq] ?? freq}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {frequency === 'weekdays' ? (
                <>
                  <Text style={styles.subLabel}>Select weekdays</Text>
                  <View style={styles.weekdayRow}>
                    {WEEKDAY_CHIPS.map(day => {
                      const selected = weekdays.includes(day.id);
                      return (
                        <TouchableOpacity
                          key={day.id}
                          style={[
                            styles.weekdayChip,
                            selected && styles.weekdayChipActive,
                          ]}
                          onPress={() => toggleWeekday(day.id)}
                        >
                          <Text
                            style={[
                              styles.weekdayText,
                              selected && styles.weekdayTextActive,
                            ]}
                          >
                            {day.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}

              <Text style={styles.subLabel}>For how long?</Text>
              <View style={styles.chipRow}>
                {availablePlanDays.map(days => (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.chip,
                      planDays === days && styles.chipActive,
                    ]}
                    onPress={() => setPlanDays(days)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        planDays === days && styles.chipTextActive,
                      ]}
                    >
                      {formatPlanDaysLabel(days)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.cutoffInfo}>
                Starts tomorrow. Orders after 8:00 PM start the day after.
              </Text>

              <View style={styles.summaryBox}>
                <Text style={styles.summaryLine}>
                  {deliveries} deliveries × {formatRupeesFromPaise(unitPricePaise * quantity)} ={' '}
                  {formatRupeesFromPaise(lineTotalPaise)}
                </Text>
                <Text style={styles.summaryNote}>
                  Added to your wallet and deducted after each delivery
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.cutoffInfo}>
              Delivery: tomorrow morning before 7:00 AM
            </Text>
          )}
        </View>

        {/* Quantity */}
        <View style={styles.qtyRow}>
          <Text style={styles.sectionLabel}>Quantity</Text>
          <View style={styles.qtyControls}>
            <TouchableOpacity
              style={styles.qtyBtn}
              onPress={() => setQuantity(q => Math.max(1, q - 1))}
            >
              <Text style={styles.qtyBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.qtyVal}>{quantity}</Text>
            <TouchableOpacity
              style={styles.qtyBtn}
              onPress={() => setQuantity(q => Math.min(10, q + 1))}
            >
              <Text style={styles.qtyBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <CommonButton
          title={`Add to cart • ${formatRupeesFromPaise(lineTotalPaise)}`}
          onPress={handleAddToCart}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  hero: {
    height: VS(170),
    borderRadius: MS(16),
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: VS(16),
  },
  category: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.primaryContainer,
    textTransform: 'uppercase',
  },
  name: {
    marginTop: VS(4),
    fontFamily: Fonts.bold,
    fontSize: MS(22),
    fontWeight: '700',
    color: LightTheme.onBackground,
  },
  unit: {
    marginTop: VS(2),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    marginTop: VS(10),
  },
  price: {
    fontFamily: Fonts.bold,
    fontSize: MS(22),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  mrp: {
    fontFamily: Fonts.regular,
    fontSize: MS(15),
    color: LightTheme.outline,
    textDecorationLine: 'line-through',
  },
  desc: {
    marginTop: VS(10),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    lineHeight: MS(20),
    color: LightTheme.onSurfaceVariant,
  },
  section: {
    marginTop: VS(20),
    backgroundColor: LightTheme.surface,
    padding: MS(14),
    borderRadius: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  onlyLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
  },
  sectionLabel: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: HS(10),
  },
  toggleBtn: {
    flex: 1,
    height: VS(42),
    borderRadius: MS(10),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LightTheme.surfaceLow,
  },
  toggleBtnActive: {
    backgroundColor: LightTheme.primarySoft,
    borderColor: LightTheme.primary,
  },
  toggleText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
  },
  toggleTextActive: {
    color: LightTheme.primary,
    fontWeight: '700',
  },
  subLabel: {
    marginTop: VS(14),
    marginBottom: VS(8),
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: HS(8),
  },
  chip: {
    paddingHorizontal: HS(12),
    paddingVertical: VS(7),
    borderRadius: MS(999),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    backgroundColor: LightTheme.surfaceLow,
  },
  chipActive: {
    backgroundColor: LightTheme.primary,
    borderColor: LightTheme.primary,
  },
  chipText: {
    fontFamily: Fonts.medium,
    fontSize: MS(13),
    color: LightTheme.onSurface,
  },
  chipTextActive: {
    color: LightTheme.onPrimary,
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: HS(6),
  },
  weekdayChip: {
    flex: 1,
    height: MS(36),
    borderRadius: MS(18),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LightTheme.surfaceLow,
  },
  weekdayChipActive: {
    backgroundColor: LightTheme.primary,
    borderColor: LightTheme.primary,
  },
  weekdayText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.onSurface,
  },
  weekdayTextActive: {
    color: LightTheme.onPrimary,
  },
  cutoffInfo: {
    marginTop: VS(12),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  summaryBox: {
    marginTop: VS(12),
    backgroundColor: LightTheme.primarySoft,
    borderRadius: MS(10),
    padding: MS(12),
  },
  summaryLine: {
    fontFamily: Fonts.bold,
    fontSize: MS(14),
    fontWeight: '700',
    color: LightTheme.primary,
  },
  summaryNote: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  qtyRow: {
    marginTop: VS(18),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    padding: MS(14),
    borderRadius: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(14),
  },
  qtyBtn: {
    width: MS(34),
    height: MS(34),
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
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  footer: {
    padding: HS(16),
    backgroundColor: LightTheme.surface,
    borderTopWidth: 1,
    borderTopColor: LightTheme.outlineVariant,
  },
});

export default ProductDetails;
