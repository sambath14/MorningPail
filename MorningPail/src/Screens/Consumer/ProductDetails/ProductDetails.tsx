import React, { useState } from 'react';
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
import Header from '../../../Components/Header/Header';
import { addToCart } from '../../../Hooks/Redux/Cart';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import {
  RootStackParamList,
  SubscriptionDuration,
  SubscriptionFrequency,
} from '../../Utils/Types';

const DEFAULT_FREQUENCIES: SubscriptionFrequency[] = [
  'Daily',
  'Alternate',
  'Weekdays',
  'Weekends',
];

const DEFAULT_DURATIONS: SubscriptionDuration[] = [
  '1 week',
  '2 weeks',
  '1 month',
  '3 months',
];

const ProductDetails: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ProductDetails'>>();
  const dispatch = useDispatch();
  const { product } = route.params;

  const enabledFrequencies =
    product.enabledFrequencies && product.enabledFrequencies.length > 0
      ? product.enabledFrequencies
      : DEFAULT_FREQUENCIES;
  const enabledDurations =
    product.enabledDurations && product.enabledDurations.length > 0
      ? product.enabledDurations
      : DEFAULT_DURATIONS;

  const [orderType, setOrderType] = useState<'once' | 'subscribe'>(
    product.subscribable ? 'subscribe' : 'once',
  );
  const [frequency, setFrequency] = useState<SubscriptionFrequency>(
    enabledFrequencies[0],
  );
  const [duration, setDuration] = useState<SubscriptionDuration>(
    enabledDurations[0],
  );
  const [quantity, setQuantity] = useState(1);

  const handleAddToCart = () => {
    dispatch(
      addToCart({
        id: `${product.id}_${orderType}_${frequency}_${duration}_${Date.now()}`,
        product,
        quantity,
        orderType,
        frequency: orderType === 'subscribe' ? frequency : undefined,
        duration: orderType === 'subscribe' ? duration : undefined,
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
          <Text style={styles.price}>₹{product.price}</Text>
          {product.mrp && product.mrp > product.price ? (
            <Text style={styles.mrp}>₹{product.mrp}</Text>
          ) : null}
        </View>

        {product.description ? (
          <Text style={styles.desc}>{product.description}</Text>
        ) : null}

        {/* Buy once | Subscribe */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Delivery Plan</Text>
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
            {product.subscribable ? (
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
            ) : null}
          </View>

          {product.subscribable && orderType === 'subscribe' ? (
            <>
              <Text style={styles.subLabel}>Frequency</Text>
              <View style={styles.chipRow}>
                {enabledFrequencies.map(freq => (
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
                      {freq}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.subLabel}>Duration</Text>
              <View style={styles.chipRow}>
                {enabledDurations.map(dur => (
                  <TouchableOpacity
                    key={dur}
                    style={[
                      styles.chip,
                      duration === dur && styles.chipActive,
                    ]}
                    onPress={() => setDuration(dur)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        duration === dur && styles.chipTextActive,
                      ]}
                    >
                      {dur}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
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
              onPress={() => setQuantity(q => q + 1)}
            >
              <Text style={styles.qtyBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <CommonButton
          title={`Add to Cart • ₹${product.price * quantity}`}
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
  sectionLabel: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: HS(10),
    marginTop: VS(10),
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
