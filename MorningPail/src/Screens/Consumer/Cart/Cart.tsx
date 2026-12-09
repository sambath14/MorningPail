import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RazorpayCheckout from 'react-native-razorpay';
import { useDispatch, useSelector } from 'react-redux';
import { get, post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import BottomSheet from '../../../Components/Modals/BottomSheet';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import {
  clearCart,
  removeFromCart,
  updateCartQuantity,
} from '../../../Hooks/Redux/Cart';
import { RootState } from '../../../Hooks/Redux/Store';
import { Storage } from '../../../Hooks/Storage';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import {
  calculateLineTotalPaise,
  countDeliveries,
  formatRupeesFromPaise,
  PlanFrequency,
} from '../../Utils/Pricing';
import {
  CartItem,
  CartPreviewResponse,
  RootStackParamList,
} from '../../Utils/Types';

const toApiFrequency = (freq?: string): PlanFrequency => {
  const lower = (freq ?? 'daily').toLowerCase();
  if (lower.startsWith('alt')) {
    return 'alternate';
  }
  if (lower.startsWith('week')) {
    return 'weekdays';
  }
  return 'daily';
};

const toPlanDays = (item: CartItem): number => {
  if (item.planDays && item.planDays > 0) {
    return item.planDays;
  }
  if (item.duration === '1 week') {
    return 7;
  }
  if (item.duration === '2 weeks') {
    return 14;
  }
  if (item.duration === '3 months') {
    return 90;
  }
  return 28;
};

const Cart: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();
  const { items } = useSelector((state: RootState) => state.cart);
  const user = useSelector((state: RootState) => state.auth.user);

  const [isOnline, setIsOnline] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [serverPreview, setServerPreview] =
    useState<CartPreviewResponse | null>(null);
  const [paying, setPaying] = useState(false);
  const [verifyingOverlay, setVerifyingOverlay] = useState(false);
  const [priceChangedModal, setPriceChangedModal] = useState(false);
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

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsub = NetInfo.addEventListener(state => {
      setIsOnline(
        Boolean(state.isConnected && state.isInternetReachable !== false),
      );
    });
    return () => unsub();
  }, []);

  const buildLinesPayload = useCallback(
    () =>
      items.map(item => {
        if (item.orderType === 'subscribe') {
          const frequency = toApiFrequency(item.frequency);
          const planDays = toPlanDays(item);
          return {
            type: 'subscription' as const,
            productId: item.product.id,
            qty: item.quantity,
            frequency,
            weekdays: frequency === 'weekdays' ? item.weekdays ?? [1, 3, 5] : null,
            planDays,
          };
        }
        return {
          type: 'one_time' as const,
          productId: item.product.id,
          qty: item.quantity,
        };
      }),
    [items],
  );

  // Instant local pricing
  const localTotals = useMemo(() => {
    let subscriptionTotalPaise = 0;
    let oneTimeTotalPaise = 0;

    items.forEach(item => {
      const unitPaise = item.product.pricePaise ?? item.product.price * 100;
      if (item.orderType === 'subscribe') {
        const deliveries = countDeliveries(
          toApiFrequency(item.frequency),
          toPlanDays(item),
          item.weekdays,
        );
        subscriptionTotalPaise += calculateLineTotalPaise(
          unitPaise,
          item.quantity,
          deliveries,
        );
      } else {
        oneTimeTotalPaise += calculateLineTotalPaise(unitPaise, item.quantity, 1);
      }
    });

    const payablePaise = subscriptionTotalPaise + oneTimeTotalPaise;
    return {
      subscriptionTotalPaise,
      oneTimeTotalPaise,
      discountPaise: 0,
      bonusPaise: 0,
      payablePaise,
      walletCreditPaise: subscriptionTotalPaise,
      nudges: [],
    };
  }, [items]);

  const fetchPreview = useCallback(async () => {
    if (items.length === 0 || !isOnline) {
      setServerPreview(null);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const res = await post<{
        data?: CartPreviewResponse;
      } & Partial<CartPreviewResponse>>(ENDPOINTS.CART_PREVIEW, {
        lines: buildLinesPayload(),
      });
      const preview = res?.data ?? (res as CartPreviewResponse);
      if (preview && typeof preview.payablePaise === 'number') {
        setServerPreview(preview);
      }
    } catch {
      // Keep local totals if server preview is unavailable
      setPreviewError(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [buildLinesPayload, isOnline, items.length]);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      fetchPreview();
    }, 350);
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [fetchPreview]);

  const checkPendingCheckout = useCallback(async () => {
    const pending = Storage.getPendingCheckout();
    if (!pending || !isOnline) {
      return;
    }
    try {
      const res = await get<{
        data?: { status: 'pending' | 'paid' | 'failed'; walletCreditPaise?: number };
        status?: 'pending' | 'paid' | 'failed';
        walletCreditPaise?: number;
      }>(ENDPOINTS.CHECKOUT_STATUS(pending.paymentId));

      const status = res?.data?.status ?? res?.status;
      if (status === 'paid') {
        Storage.clearPendingCheckout();
        dispatch(clearCart());
        setResultSheet({
          visible: true,
          success: true,
          title: 'Payment Successful',
          message: 'Your payment was confirmed.',
          paymentId: pending.orderId,
        });
      } else if (status === 'failed') {
        Storage.clearPendingCheckout();
        setResultSheet({
          visible: true,
          success: false,
          title: 'Payment Failed',
          message: 'Your previous payment attempt failed. Please retry.',
        });
      }
    } catch {
      // Ignore transient check failure
    }
  }, [dispatch, isOnline]);

  useEffect(() => {
    checkPendingCheckout();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkPendingCheckout();
      }
    });
    return () => sub.remove();
  }, [checkPendingCheckout]);

  const activeTotals = serverPreview ?? localTotals;
  const subscriptionItems = items.filter(i => i.orderType === 'subscribe');
  const oneTimeItems = items.filter(i => i.orderType === 'once');

  const hasConfirmedLocation = Boolean(
    user?.locationConfirmed && user?.address && user.address.trim().length > 0,
  );

  const handlePay = async () => {
    if (items.length === 0) {
      return;
    }
    if (!isOnline) {
      Toast('You are offline. Connect to internet to pay.');
      return;
    }
    if (!hasConfirmedLocation) {
      Toast('Add your delivery location to continue');
      navigation.navigate('Profile');
      return;
    }

    setPaying(true);
    try {
      const res = await post<{
        data?: {
          paymentId: number | string;
          orderId: string;
          amountPaise: number;
          currency: string;
          keyId: string;
        };
        paymentId?: number | string;
        orderId?: string;
        amountPaise?: number;
        keyId?: string;
      }>(ENDPOINTS.CART_CHECKOUT, {
        lines: buildLinesPayload(),
        expectedPayablePaise: activeTotals.payablePaise,
      });

      const order = res?.data ?? res;
      if (!order?.orderId || !order?.keyId) {
        throw new Error('Invalid order response from server');
      }

      Storage.setPendingCheckout({
        paymentId: order.paymentId ?? order.orderId,
        orderId: order.orderId,
        amountPaise: order.amountPaise ?? activeTotals.payablePaise,
        createdAt: new Date().toISOString(),
      });

      const paymentData = await RazorpayCheckout.open({
        description: 'MorningPail Order',
        currency: 'INR',
        key: order.keyId,
        amount: order.amountPaise ?? activeTotals.payablePaise,
        name: 'MorningPail',
        order_id: order.orderId,
        prefill: {
          contact: user?.phone ?? '',
          name: user?.name ?? 'MorningPail Customer',
        },
        theme: { color: LightTheme.primary },
      });

      setVerifyingOverlay(true);
      const verifyRes = await post<{
        data?: { status: string; walletCreditPaise?: number };
        status?: string;
        walletCreditPaise?: number;
      }>(ENDPOINTS.PAYMENT_VERIFY, {
        paymentId: order.paymentId,
        razorpayOrderId: paymentData.razorpay_order_id,
        razorpayPaymentId: paymentData.razorpay_payment_id,
        razorpaySignature: paymentData.razorpay_signature,
      });

      Storage.clearPendingCheckout();
      dispatch(clearCart());

      const creditedPaise =
        verifyRes?.data?.walletCreditPaise ??
        verifyRes?.walletCreditPaise ??
        activeTotals.walletCreditPaise;

      setResultSheet({
        visible: true,
        success: true,
        title: 'Payment Successful',
        message:
          creditedPaise > 0
            ? `Wallet credited ${formatRupeesFromPaise(creditedPaise)}`
            : 'Your one-time order is confirmed.',
        paymentId: paymentData.razorpay_payment_id,
      });
    } catch (err: unknown) {
      const errObj = err as {
        code?: number;
        description?: string;
        response?: {
          status?: number;
          data?: {
            code?: string;
            message?: string;
            data?: { preview?: CartPreviewResponse };
            preview?: CartPreviewResponse;
          };
        };
      };

      const httpStatus = errObj?.response?.status;
      if (httpStatus === 409) {
        const updatedPreview =
          errObj.response?.data?.data?.preview ?? errObj.response?.data?.preview;
        if (updatedPreview) {
          setServerPreview(updatedPreview);
        } else {
          fetchPreview();
        }
        setPriceChangedModal(true);
        return;
      }

      if (httpStatus === 422) {
        Toast('Delivery location required');
        navigation.navigate('Profile');
        return;
      }

      // User cancelled Razorpay checkout: do not show failure sheet
      const isUserCancel =
        errObj?.code === 0 ||
        (typeof errObj?.description === 'string' &&
          errObj.description.toLowerCase().includes('cancel'));
      if (isUserCancel) {
        Storage.clearPendingCheckout();
        return;
      }

      setResultSheet({
        visible: true,
        success: false,
        title: 'Payment Failed',
        message:
          errObj?.response?.data?.message ??
          errObj?.description ??
          'Payment could not be completed. Please retry.',
      });
    } finally {
      setVerifyingOverlay(false);
      setPaying(false);
    }
  };

  const renderCartItem = (item: CartItem) => {
    const unitPaise = item.product.pricePaise ?? item.product.price * 100;
    const freq = toApiFrequency(item.frequency);
    const planDays = toPlanDays(item);
    const deliveries =
      item.orderType === 'subscribe'
        ? countDeliveries(freq, planDays, item.weekdays)
        : 1;
    const linePaise = calculateLineTotalPaise(
      unitPaise,
      item.quantity,
      deliveries,
    );

    return (
      <View key={item.id} style={styles.itemCard}>
        <View style={styles.itemTop}>
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>{item.product.name}</Text>
            <Text style={styles.itemMeta}>
              {item.product.unit} • {formatRupeesFromPaise(unitPaise)}
            </Text>
            {item.orderType === 'subscribe' ? (
              <Text style={styles.subLineMeta}>
                {deliveries} deliveries × {formatRupeesFromPaise(unitPaise)} •{' '}
                {freq} ({planDays}d)
              </Text>
            ) : null}
          </View>
          <TouchableOpacity onPress={() => dispatch(removeFromCart(item.id))}>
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
          <Text style={styles.lineTotal}>{formatRupeesFromPaise(linePaise)}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Your Cart" showBack />

      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Icon name="wifi-off" size={MS(16)} color={LightTheme.onWarningContainer} />
          <Text style={styles.offlineText}>
            You are offline. Showing local estimates.
          </Text>
        </View>
      ) : null}

      {previewError ? (
        <ErrorState message={previewError} onRetry={fetchPreview} />
      ) : items.length === 0 && !resultSheet.visible ? (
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
            {/* Address Strip */}
            <TouchableOpacity
              style={[
                styles.addressStrip,
                !hasConfirmedLocation && styles.addressStripMissing,
              ]}
              onPress={() => navigation.navigate('Profile')}
            >
              <View style={styles.addressLeft}>
                <Icon
                  name={
                    hasConfirmedLocation
                      ? 'map-marker-check'
                      : 'map-marker-alert'
                  }
                  size={MS(20)}
                  color={
                    hasConfirmedLocation ? LightTheme.success : LightTheme.error
                  }
                />
                <Text
                  style={[
                    styles.addressText,
                    !hasConfirmedLocation && { color: LightTheme.onErrorContainer },
                  ]}
                  numberOfLines={1}
                >
                  {hasConfirmedLocation
                    ? `Deliver to: ${user?.address}`
                    : 'Add your delivery location to continue'}
                </Text>
              </View>
              <Text style={styles.changeLink}>
                {hasConfirmedLocation ? 'Change' : 'Add'}
              </Text>
            </TouchableOpacity>

            {/* Subscriptions Section */}
            {subscriptionItems.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Subscriptions</Text>
                {subscriptionItems.map(renderCartItem)}
              </View>
            ) : null}

            {/* One-time Items Section */}
            {oneTimeItems.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>One-time items</Text>
                {oneTimeItems.map(renderCartItem)}
              </View>
            ) : null}

            {/* Server Offer Nudge */}
            {activeTotals.nudges.length > 0 ? (
              <View style={styles.nudgeCard}>
                <Icon
                  name="tag-outline"
                  size={MS(18)}
                  color={LightTheme.warning}
                />
                <Text style={styles.nudgeText}>
                  {activeTotals.nudges[0].message}
                </Text>
              </View>
            ) : null}

            {/* Bill Details */}
            <View style={styles.billCard}>
              <View style={styles.billHeaderRow}>
                <Text style={styles.billHeader}>Bill details</Text>
                {previewLoading ? (
                  <ActivityIndicator size="small" color={LightTheme.primary} />
                ) : null}
              </View>

              {activeTotals.subscriptionTotalPaise > 0 ? (
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>
                    Subscription amount (added to wallet)
                  </Text>
                  <Text style={styles.billVal}>
                    {formatRupeesFromPaise(activeTotals.subscriptionTotalPaise)}
                  </Text>
                </View>
              ) : null}

              {activeTotals.bonusPaise > 0 ? (
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Bonus credit</Text>
                  <Text style={[styles.billVal, { color: LightTheme.success }]}>
                    +{formatRupeesFromPaise(activeTotals.bonusPaise)}
                  </Text>
                </View>
              ) : null}

              {activeTotals.oneTimeTotalPaise > 0 ? (
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>
                    One-time items (paid directly)
                  </Text>
                  <Text style={styles.billVal}>
                    {formatRupeesFromPaise(activeTotals.oneTimeTotalPaise)}
                  </Text>
                </View>
              ) : null}

              {activeTotals.discountPaise > 0 ? (
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Discount</Text>
                  <Text style={[styles.billVal, { color: LightTheme.success }]}>
                    −{formatRupeesFromPaise(activeTotals.discountPaise)}
                  </Text>
                </View>
              ) : null}

              <View style={[styles.billRow, styles.billTotalRow]}>
                <Text style={styles.billTotalLabel}>To pay</Text>
                <Text style={styles.billTotalVal}>
                  {formatRupeesFromPaise(activeTotals.payablePaise)}
                </Text>
              </View>

              {activeTotals.walletCreditPaise > 0 ? (
                <Text style={styles.walletCreditNote}>
                  Wallet will receive{' '}
                  {formatRupeesFromPaise(activeTotals.walletCreditPaise)}
                </Text>
              ) : null}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <CommonButton
              title={
                verifyingOverlay
                  ? 'Confirming your payment...'
                  : hasConfirmedLocation
                    ? `Pay ${formatRupeesFromPaise(activeTotals.payablePaise)}`
                    : 'Add delivery location to Pay'
              }
              onPress={handlePay}
              loading={paying || verifyingOverlay}
              disabled={!hasConfirmedLocation || !isOnline}
            />
          </View>
        </>
      )}

      {/* 409 Price Changed Confirmation */}
      <ConfirmModal
        visible={priceChangedModal}
        title="Prices Updated"
        message={`Your cart total was updated by the server to ${formatRupeesFromPaise(
          activeTotals.payablePaise,
        )}. Proceed with updated total?`}
        confirmLabel="Confirm & Pay"
        onConfirm={() => {
          setPriceChangedModal(false);
          handlePay();
        }}
        onCancel={() => setPriceChangedModal(false)}
      />

      {/* Payment Success / Failure Sheet */}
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
            color={resultSheet.success ? LightTheme.success : LightTheme.error}
          />
          <Text style={styles.sheetMessage}>{resultSheet.message}</Text>
          {resultSheet.paymentId ? (
            <Text style={styles.paymentId}>Ref: {resultSheet.paymentId}</Text>
          ) : null}
          <CommonButton
            title={resultSheet.success ? 'View subscriptions' : 'Retry'}
            onPress={() => {
              setResultSheet(prev => ({ ...prev, visible: false }));
              if (resultSheet.success) {
                navigation.navigate('ConsumerTabs');
              } else {
                handlePay();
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
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.warningContainer,
    paddingHorizontal: HS(16),
    paddingVertical: VS(8),
  },
  offlineText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onWarningContainer,
  },
  content: { padding: HS(16), paddingBottom: VS(32) },
  addressStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(12),
    padding: MS(12),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(14),
  },
  addressStripMissing: {
    backgroundColor: LightTheme.errorContainer,
    borderColor: LightTheme.error,
  },
  addressLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    flex: 1,
    marginRight: HS(8),
  },
  addressText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: LightTheme.onSurface,
  },
  changeLink: {
    fontFamily: Fonts.bold,
    fontSize: MS(13),
    color: LightTheme.primary,
  },
  sectionBlock: {
    marginBottom: VS(10),
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onBackground,
    marginBottom: VS(8),
  },
  itemCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(10),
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
  subLineMeta: {
    marginTop: VS(4),
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.primary,
  },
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
  nudgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.warningContainer,
    borderRadius: MS(12),
    padding: MS(12),
    marginBottom: VS(14),
  },
  nudgeText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: LightTheme.onWarningContainer,
  },
  billCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  billHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: VS(10),
  },
  billHeader: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: VS(8),
  },
  billLabel: {
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
    flex: 1,
    marginRight: HS(8),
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
  walletCreditNote: {
    marginTop: VS(8),
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.success,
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
