import React, { useState } from 'react';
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
import RazorpayCheckout from 'react-native-razorpay';
import { useDispatch, useSelector } from 'react-redux';
import { post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import Header from '../../../Components/Header/Header';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import {
  applyCoupon,
  clearCart,
  removeFromCart,
  updateCartQuantity,
} from '../../../Hooks/Redux/Cart';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const Cart: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();
  const { items, appliedCoupon, discountAmount } = useSelector(
    (state: RootState) => state.cart,
  );
  const user = useSelector((state: RootState) => state.auth.user);
  const [paying, setPaying] = useState(false);

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );
  const total = Math.max(0, subtotal - discountAmount);

  const handleApplyOffer = () => {
    if (appliedCoupon === 'MORNING20') {
      return;
    }
    dispatch(applyCoupon({ code: 'MORNING20', discountAmount: 20 }));
    Toast('Offer MORNING20 applied (₹20 off)');
  };

  const handlePay = async () => {
    if (items.length === 0) {
      return;
    }
    setPaying(true);
    try {
      const orderPayload = {
        items: items.map(i => ({
          productId: i.product.id,
          quantity: i.quantity,
          orderType: i.orderType,
          frequency: i.frequency,
          duration: i.duration,
        })),
        coupon: appliedCoupon,
        amount: total,
      };

      let razorpayOrderId = `order_mock_${Date.now()}`;
      let key = 'rzp_test_morningpail';

      try {
        const res = await post<{ orderId: string; key: string }>(
          ENDPOINTS.CART_CHECKOUT,
          orderPayload,
        );
        razorpayOrderId = res.orderId;
        key = res.key;
      } catch {
        // Fallback to mock order for dev
      }

      const paymentData = await RazorpayCheckout.open({
        description: 'MorningPail Dairy Order',
        currency: 'INR',
        key,
        amount: total * 100,
        name: 'MorningPail',
        order_id: razorpayOrderId,
        prefill: {
          contact: user?.phone ?? '9876543210',
          name: user?.name ?? 'MorningPail Customer',
        },
        theme: { color: LightTheme.primary },
      });

      await post(ENDPOINTS.PAYMENT_VERIFY, {
        razorpay_order_id: paymentData.razorpay_order_id,
        razorpay_payment_id: paymentData.razorpay_payment_id,
        razorpay_signature: paymentData.razorpay_signature,
      });

      dispatch(clearCart());
      Toast('Payment verified! Order confirmed.');
      navigation.navigate('ConsumerTabs');
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'description' in err
          ? String((err as { description: string }).description)
          : 'Payment cancelled or failed';
      Toast(message);
    } finally {
      setPaying(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Your Cart" showBack />

      {items.length === 0 ? (
        <EmptyState
          icon="cart-off"
          title="Your cart is empty"
          subtitle="Add fresh milk, paneer, or ghee to start your morning order."
          actionLabel="Browse Products"
          onAction={() => navigation.navigate('ConsumerTabs')}
        />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            {items.map(item => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.product.name}</Text>
                    <Text style={styles.itemMeta}>
                      {item.product.unit} • ₹{item.product.price}
                    </Text>
                    <View style={styles.badgeRow}>
                      <StatusBadge
                        label={
                          item.orderType === 'subscribe'
                            ? `Subscribe: ${item.frequency} (${item.duration})`
                            : 'One-Time'
                        }
                        variant={
                          item.orderType === 'subscribe' ? 'info' : 'neutral'
                        }
                      />
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={() => dispatch(removeFromCart(item.id))}
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.itemBottom}>
                  <View style={styles.qtyControls}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() =>
                        dispatch(
                          updateCartQuantity({
                            id: item.id,
                            quantity: item.quantity - 1,
                          }),
                        )
                      }
                    >
                      <Text style={styles.qtyBtnText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyVal}>{item.quantity}</Text>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() =>
                        dispatch(
                          updateCartQuantity({
                            id: item.id,
                            quantity: item.quantity + 1,
                          }),
                        )
                      }
                    >
                      <Text style={styles.qtyBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.lineTotal}>
                    ₹{item.product.price * item.quantity}
                  </Text>
                </View>
              </View>
            ))}

            {/* Offer Card */}
            <TouchableOpacity
              style={styles.offerCard}
              onPress={handleApplyOffer}
            >
              <Text style={styles.offerTitle}>
                {appliedCoupon
                  ? `Applied: ${appliedCoupon} (−₹${discountAmount})`
                  : 'Apply MORNING20 for ₹20 off'}
              </Text>
              <Text style={styles.offerAction}>
                {appliedCoupon ? 'Applied' : 'Apply'}
              </Text>
            </TouchableOpacity>

            {/* Bill Summary */}
            <View style={styles.billCard}>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Subtotal</Text>
                <Text style={styles.billVal}>₹{subtotal}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Discount</Text>
                <Text style={[styles.billVal, { color: LightTheme.success }]}>
                  −₹{discountAmount}
                </Text>
              </View>
              <View style={[styles.billRow, styles.billTotalRow]}>
                <Text style={styles.billTotalLabel}>Total Payable</Text>
                <Text style={styles.billTotalVal}>₹{total}</Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <CommonButton
              title={`Pay ₹${total}`}
              onPress={handlePay}
              loading={paying}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  itemCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(12),
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  itemInfo: { flex: 1, marginRight: HS(8) },
  itemName: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  itemMeta: {
    marginTop: VS(2),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
  badgeRow: { marginTop: VS(6) },
  removeText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.error,
  },
  itemBottom: {
    marginTop: VS(12),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(10),
  },
  qtyBtn: {
    width: MS(30),
    height: MS(30),
    borderRadius: MS(8),
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: MS(16),
    fontWeight: '700',
    color: LightTheme.primary,
  },
  qtyVal: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    color: LightTheme.onSurface,
  },
  lineTotal: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  offerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.primarySoft,
    borderRadius: MS(12),
    padding: MS(14),
    marginBottom: VS(14),
  },
  offerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: LightTheme.primary,
  },
  offerAction: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    fontWeight: '700',
    color: LightTheme.primary,
  },
  billCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: VS(8),
  },
  billLabel: {
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
  },
  billVal: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  billTotalRow: {
    borderTopWidth: 1,
    borderTopColor: LightTheme.outlineVariant,
    paddingTop: VS(10),
    marginTop: VS(4),
    marginBottom: 0,
  },
  billTotalLabel: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  billTotalVal: {
    fontFamily: Fonts.bold,
    fontSize: MS(17),
    fontWeight: '700',
    color: LightTheme.primary,
  },
  footer: {
    padding: HS(16),
    backgroundColor: LightTheme.surface,
    borderTopWidth: 1,
    borderTopColor: LightTheme.outlineVariant,
  },
});

export default Cart;
