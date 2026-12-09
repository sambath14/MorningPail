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
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RazorpayCheckout from 'react-native-razorpay';
import { useDispatch, useSelector } from 'react-redux';
import { post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import Header from '../../../Components/Header/Header';
import BottomSheet from '../../../Components/Modals/BottomSheet';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import {
  applyCoupon,
  clearCart,
  clearCoupon,
  removeFromCart,
  updateCartQuantity,
} from '../../../Hooks/Redux/Cart';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

interface CartOffer {
  code: string;
  label: string;
  discountType: 'flat' | 'percent';
  value: number;
  minSubtotal: number;
}

const OFFERS: CartOffer[] = [
  {
    code: 'MORNING20',
    label: 'Flat ₹20 OFF on any order',
    discountType: 'flat',
    value: 20,
    minSubtotal: 0,
  },
  {
    code: 'DAIRY10',
    label: '10% OFF on orders ₹300+',
    discountType: 'percent',
    value: 10,
    minSubtotal: 300,
  },
];

const Cart: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();
  const { items, appliedCoupon } = useSelector(
    (state: RootState) => state.cart,
  );
  const user = useSelector((state: RootState) => state.auth.user);
  const [paying, setPaying] = useState(false);
  const [resultSheet, setResultSheet] = useState<{
    visible: boolean;
    success: boolean;
    title: string;
    message: string;
    paymentId?: string;
  }>({
    visible: false,
    success: false,
    title: '',
    message: '',
  });

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );

  const selectedOffer = OFFERS.find(o => o.code === appliedCoupon) ?? null;
  const computedDiscount =
    selectedOffer && subtotal >= selectedOffer.minSubtotal
      ? selectedOffer.discountType === 'percent'
        ? Math.round((subtotal * selectedOffer.value) / 100)
        : Math.min(subtotal, selectedOffer.value)
      : 0;
  const total = Math.max(0, subtotal - computedDiscount);

  const hasConfirmedLocation = Boolean(
    user?.locationConfirmed && user?.address && user.address.trim().length > 0,
  );

  const nudgeOffer = OFFERS.find(o => subtotal < o.minSubtotal);
  const nudgeRemaining = nudgeOffer ? nudgeOffer.minSubtotal - subtotal : 0;

  const handleSelectOffer = (offer: CartOffer) => {
    if (appliedCoupon === offer.code) {
      dispatch(clearCoupon());
      Toast(`${offer.code} removed`);
      return;
    }
    if (subtotal < offer.minSubtotal) {
      Toast(`Add ₹${offer.minSubtotal - subtotal} more to unlock ${offer.code}`);
      return;
    }
    const discount =
      offer.discountType === 'percent'
        ? Math.round((subtotal * offer.value) / 100)
        : Math.min(subtotal, offer.value);
    dispatch(applyCoupon({ code: offer.code, discountAmount: discount }));
    Toast(
      `${offer.code} applied (${
        offer.discountType === 'percent' ? `${offer.value}%` : `₹${offer.value}`
      } OFF)`,
    );
  };

  const handlePay = async () => {
    if (items.length === 0) {
      return;
    }
    if (!hasConfirmedLocation) {
      Toast('Please confirm your delivery location before paying');
      navigation.navigate('Profile');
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
      setResultSheet({
        visible: true,
        success: true,
        title: 'Payment Successful',
        message: 'Your MorningPail order is confirmed and scheduled.',
        paymentId: paymentData.razorpay_payment_id,
      });
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'description' in err
          ? String((err as { description: string }).description)
          : 'Payment could not be completed. Please try again.';
      setResultSheet({
        visible: true,
        success: false,
        title: 'Payment Failed',
        message,
      });
    } finally {
      setPaying(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Your Cart" showBack />

      {items.length === 0 && !resultSheet.visible ? (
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
            {/* Delivery Location Gate */}
            {!hasConfirmedLocation ? (
              <View style={styles.locationWarningCard}>
                <View style={styles.locationWarningLeft}>
                  <Icon
                    name="map-marker-alert-outline"
                    size={MS(22)}
                    color={LightTheme.error}
                  />
                  <View style={styles.locationTextWrap}>
                    <Text style={styles.locationWarningTitle}>
                      Delivery Location Required
                    </Text>
                    <Text style={styles.locationWarningSub}>
                      Confirm your address & pin in Profile before paying.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.confirmLocBtn}
                  onPress={() => navigation.navigate('Profile')}
                >
                  <Text style={styles.confirmLocText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.locationConfirmedCard}>
                <Icon
                  name="map-marker-check-outline"
                  size={MS(20)}
                  color={LightTheme.success}
                />
                <Text style={styles.locationConfirmedText} numberOfLines={1}>
                  Delivering to: {user?.address}
                </Text>
              </View>
            )}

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

            {/* Offer Nudges & Bonus */}
            {nudgeOffer && nudgeRemaining > 0 ? (
              <View style={styles.nudgeBanner}>
                <Icon
                  name="tag-outline"
                  size={MS(18)}
                  color={LightTheme.warning}
                />
                <Text style={styles.nudgeText}>
                  Add ₹{nudgeRemaining} more to unlock{' '}
                  {nudgeOffer.discountType === 'percent'
                    ? `${nudgeOffer.value}% OFF`
                    : `₹${nudgeOffer.value} OFF`}{' '}
                  ({nudgeOffer.code})
                </Text>
              </View>
            ) : null}

            <View style={styles.offersSection}>
              <Text style={styles.offersHeader}>Available Offers</Text>
              {OFFERS.map(offer => {
                const isApplied = appliedCoupon === offer.code;
                const bonusLabel =
                  offer.discountType === 'percent'
                    ? `${offer.value}% OFF`
                    : `₹${offer.value} OFF`;
                return (
                  <TouchableOpacity
                    key={offer.code}
                    style={[
                      styles.offerCard,
                      isApplied && styles.offerCardActive,
                    ]}
                    onPress={() => handleSelectOffer(offer)}
                  >
                    <View style={styles.offerLeft}>
                      <View style={styles.offerTopRow}>
                        <Text style={styles.offerCode}>{offer.code}</Text>
                        <StatusBadge
                          label={bonusLabel}
                          variant={isApplied ? 'success' : 'info'}
                        />
                      </View>
                      <Text style={styles.offerTitle}>{offer.label}</Text>
                    </View>
                    <Text style={styles.offerAction}>
                      {isApplied ? 'Remove' : 'Apply'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Bill Summary */}
            <View style={styles.billCard}>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Subtotal</Text>
                <Text style={styles.billVal}>₹{subtotal}</Text>
              </View>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>
                  Offer Bonus (
                  {selectedOffer
                    ? selectedOffer.discountType === 'percent'
                      ? `${selectedOffer.value}%`
                      : `₹${selectedOffer.value}`
                    : '₹0'}
                  )
                </Text>
                <Text style={[styles.billVal, { color: LightTheme.success }]}>
                  −₹{computedDiscount}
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
              title={
                hasConfirmedLocation
                  ? `Pay ₹${total}`
                  : 'Confirm Location to Pay'
              }
              onPress={handlePay}
              loading={paying}
              disabled={!hasConfirmedLocation}
            />
          </View>
        </>
      )}

      <BottomSheet
        visible={resultSheet.visible}
        title={resultSheet.title}
        onClose={() => {
          setResultSheet(prev => ({ ...prev, visible: false }));
          if (resultSheet.success) {
            navigation.navigate('ConsumerTabs');
          }
        }}
      >
        <View style={styles.sheetContent}>
          <Icon
            name={resultSheet.success ? 'check-circle' : 'alert-circle'}
            size={MS(48)}
            color={
              resultSheet.success ? LightTheme.success : LightTheme.error
            }
          />
          <Text style={styles.sheetMessage}>{resultSheet.message}</Text>
          {resultSheet.paymentId ? (
            <Text style={styles.paymentId}>
              Ref: {resultSheet.paymentId}
            </Text>
          ) : null}
          <CommonButton
            title={resultSheet.success ? 'Back to Home' : 'Close'}
            onPress={() => {
              setResultSheet(prev => ({ ...prev, visible: false }));
              if (resultSheet.success) {
                navigation.navigate('ConsumerTabs');
              }
            }}
            style={styles.sheetBtn}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  locationWarningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.errorContainer,
    borderRadius: MS(12),
    padding: MS(12),
    marginBottom: VS(14),
  },
  locationWarningLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: HS(8),
  },
  locationTextWrap: { marginLeft: HS(8), flex: 1 },
  locationWarningTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    fontWeight: '700',
    color: LightTheme.onErrorContainer,
  },
  locationWarningSub: {
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onErrorContainer,
  },
  confirmLocBtn: {
    backgroundColor: LightTheme.error,
    paddingHorizontal: HS(12),
    paddingVertical: VS(7),
    borderRadius: MS(8),
  },
  confirmLocText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: '#FFFFFF',
    fontWeight: '600',
  },
  locationConfirmedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.successContainer,
    borderRadius: MS(10),
    paddingHorizontal: HS(12),
    paddingVertical: VS(9),
    marginBottom: VS(14),
  },
  locationConfirmedText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onSuccessContainer,
  },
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
  nudgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.warningContainer,
    borderRadius: MS(10),
    paddingHorizontal: HS(12),
    paddingVertical: VS(9),
    marginBottom: VS(12),
  },
  nudgeText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.onWarningContainer,
  },
  offersSection: {
    marginBottom: VS(14),
  },
  offersHeader: {
    fontFamily: Fonts.bold,
    fontSize: MS(14),
    fontWeight: '700',
    color: LightTheme.onBackground,
    marginBottom: VS(8),
  },
  offerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(12),
    padding: MS(12),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(8),
  },
  offerCardActive: {
    backgroundColor: LightTheme.primarySoft,
    borderColor: LightTheme.primary,
  },
  offerLeft: { flex: 1, marginRight: HS(10) },
  offerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    marginBottom: VS(4),
  },
  offerCode: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  offerTitle: {
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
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
  sheetContent: {
    alignItems: 'center',
    paddingVertical: VS(8),
  },
  sheetMessage: {
    marginTop: VS(12),
    fontFamily: Fonts.medium,
    fontSize: MS(15),
    color: LightTheme.onSurface,
    textAlign: 'center',
  },
  paymentId: {
    marginTop: VS(6),
    fontFamily: Fonts.mono,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  sheetBtn: {
    width: '100%',
    marginTop: VS(20),
  },
});

export default Cart;
