import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import Icon from '../../../Components/Icon/Icon';
import RazorpayCheckout from 'react-native-razorpay';
import { useSelector } from 'react-redux';
import {
  extractErrorMessage,
  get,
  getList,
  post,
} from '../../../ApiClient/ApiClient';
import {
  CartPreviewRequest,
  CartPreviewResponse,
  CheckoutCreateOrderRequest,
  CheckoutCreateOrderResponse,
  CheckoutVerifyRequest,
  CheckoutVerifyResponse,
  HomeOffer,
  WalletLedgerItem,
  WalletResponse,
} from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import InputComponent from '../../../Components/InputComponents/InputComponent';
import Loader from '../../../Components/Loader/Loader';
import BottomSheet from '../../../Components/Modals/BottomSheet';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { formatRupeesFromPaise } from '../../Utils/Pricing';

const PRESET_AMOUNTS = [500, 1000, 2000, 3000];

const Wallet: React.FC = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletLedgerItem[] | null>(
    null,
  );
  const [offerBanner, setOfferBanner] = useState<HomeOffer | null>(null);
  const [amount, setAmount] = useState<string>('2000');
  const [loading, setLoading] = useState(true);
  const [recharging, setRecharging] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewBonusPaise, setPreviewBonusPaise] = useState<number>(0);
  const [resultSheet, setResultSheet] = useState<{
    visible: boolean;
    success: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    success: false,
    title: '',
    message: '',
  });
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const unsub = NetInfo.addEventListener(state => {
      if (isMountedRef.current) {
        setIsOnline(
          Boolean(state.isConnected && state.isInternetReachable !== false),
        );
      }
    });
    return () => {
      isMountedRef.current = false;
      unsub();
    };
  }, []);

  const loadWallet = useCallback(async () => {
    if (isMountedRef.current) {
      setError(null);
    }
    try {
      const [walletRes, ledgerRes, offersRes] = await Promise.allSettled([
        get<WalletResponse>(ENDPOINTS.CUSTOMER_WALLET),
        getList<WalletLedgerItem>(ENDPOINTS.CUSTOMER_WALLET_LEDGER),
        get<HomeOffer[]>(ENDPOINTS.OFFERS),
      ]);

      if (!isMountedRef.current) {
        return;
      }

      if (walletRes.status === 'rejected') {
        setError(extractErrorMessage(walletRes.reason));
      } else {
        setWallet(walletRes.value ?? null);
      }

      if (ledgerRes.status === 'fulfilled') {
        setTransactions(ledgerRes.value?.items ?? []);
      } else {
        setTransactions([]);
      }

      if (offersRes.status === 'fulfilled') {
        const list = Array.isArray(offersRes.value) ? offersRes.value : [];
        const rechargeOffer = list.find(o => o.type === 'recharge_bonus');
        setOfferBanner(rechargeOffer ?? null);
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
    loadWallet();
  }, [loadWallet]);

  const numericAmount = Number(amount) || 0;
  const amountPaise = numericAmount * 100;

  useEffect(() => {
    if (!isOnline || amountPaise < 10000) {
      setPreviewBonusPaise(0);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const payload: CartPreviewRequest = {
          lines: [{ type: 'recharge', amountPaise }],
        };
        const preview = await post<CartPreviewResponse>(
          ENDPOINTS.CART_PREVIEW,
          payload,
        );
        setPreviewBonusPaise(preview?.bonusPaise ?? 0);
      } catch {
        setPreviewBonusPaise(0);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [amountPaise, isOnline]);

  const handleRecharge = async () => {
    if (!isOnline) {
      Toast('You are offline. Connect to internet to recharge.');
      return;
    }
    if (numericAmount < 100) {
      Toast('Minimum recharge is ₹100');
      return;
    }

    setRecharging(true);
    try {
      const createPayload: CheckoutCreateOrderRequest = {
        lines: [{ type: 'recharge', amountPaise }],
        expectedPayablePaise: amountPaise,
      };
      const order = await post<CheckoutCreateOrderResponse>(
        ENDPOINTS.CHECKOUT_CREATE_ORDER,
        createPayload,
      );

      const paymentData = await RazorpayCheckout.open({
        description: 'MorningPail Wallet Recharge',
        currency: order.currency,
        key: order.keyId,
        amount: order.amountPaise,
        name: 'MorningPail',
        order_id: order.orderId,
        prefill: {
          contact: user?.phone ?? '',
          name: user?.name ?? 'MorningPail Customer',
        },
        theme: { color: LightTheme.primary },
      });

      const verifyPayload: CheckoutVerifyRequest = {
        razorpayOrderId: paymentData.razorpay_order_id,
        razorpayPaymentId: paymentData.razorpay_payment_id,
        razorpaySignature: paymentData.razorpay_signature,
      };
      const verifyRes = await post<CheckoutVerifyResponse>(
        ENDPOINTS.CHECKOUT_VERIFY,
        verifyPayload,
      );

      await loadWallet();
      setResultSheet({
        visible: true,
        success: true,
        title: 'Recharge Successful',
        message: `Wallet credited ${formatRupeesFromPaise(
          verifyRes.walletCreditPaise,
        )}`,
      });
    } catch (err: unknown) {
      const errObj = err as { code?: number; description?: string };
      const isCancel =
        errObj?.code === 0 ||
        (typeof errObj?.description === 'string' &&
          errObj.description.toLowerCase().includes('cancel'));
      if (!isCancel) {
        setResultSheet({
          visible: true,
          success: false,
          title: 'Recharge Failed',
          message: extractErrorMessage(err),
        });
      }
    } finally {
      setRecharging(false);
    }
  };

  if (loading && wallet === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Wallet" showConsumerActions />
        <Loader message="Loading wallet..." />
      </SafeAreaView>
    );
  }

  const txList = transactions ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Wallet" showConsumerActions />

      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Icon
            name="wifi_off"
            size={MS(16)}
            color={LightTheme.onWarningContainer}
          />
          <Text style={styles.offlineText}>
            You are offline. Recharges require an internet connection.
          </Text>
        </View>
      ) : null}

      {error ? (
        <ErrorState message={error} onRetry={loadWallet} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Available Balance</Text>
            <Text style={styles.balanceValue}>
              {formatRupeesFromPaise(wallet?.availablePaise ?? 0)}
            </Text>
            <Text style={styles.balanceSub}>
              Auto-deducted daily after 7:00 AM delivery
            </Text>
          </View>

          <View style={styles.rechargeCard}>
            <Text style={styles.sectionTitle}>Add Money</Text>
            {offerBanner ? (
              <View style={styles.offerStrip}>
                <Icon
                  name="card_giftcard"
                  size={MS(16)}
                  color={LightTheme.primary}
                />
                <Text style={styles.offerStripText}>
                  {offerBanner.displayText}
                </Text>
              </View>
            ) : null}

            <View style={styles.presetRow}>
              {PRESET_AMOUNTS.map(val => (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.presetChip,
                    amount === String(val) && styles.presetChipActive,
                  ]}
                  onPress={() => setAmount(String(val))}
                >
                  <Text
                    style={[
                      styles.presetText,
                      amount === String(val) && styles.presetTextActive,
                    ]}
                  >
                    ₹{val}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <InputComponent
              label="Custom Amount (₹)"
              keyboardType="number-pad"
              value={amount}
              onChangeText={setAmount}
            />

            {previewBonusPaise > 0 ? (
              <Text style={styles.offerPreview}>
                Bonus credit: +{formatRupeesFromPaise(previewBonusPaise)}
              </Text>
            ) : null}

            <CommonButton
              title={`Recharge ₹${numericAmount}`}
              onPress={handleRecharge}
              loading={recharging}
              disabled={!isOnline}
            />
          </View>

          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          {txList.length === 0 ? (
            <EmptyState title="No transactions yet" />
          ) : (
            txList.map(tx => (
              <View key={tx.id} style={styles.txRow}>
                <View style={styles.txLeft}>
                  <Text style={styles.txDesc}>{tx.reason}</Text>
                  <Text style={styles.txDate}>{tx.createdAt}</Text>
                </View>
                <Text
                  style={[
                    styles.txAmount,
                    {
                      color:
                        tx.type === 'credit'
                          ? LightTheme.success
                          : LightTheme.onSurface,
                    },
                  ]}
                >
                  {tx.type === 'credit' ? '+' : '−'}
                  {formatRupeesFromPaise(tx.amountPaise)}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <BottomSheet
        visible={resultSheet.visible}
        title={resultSheet.title}
        onClose={() => setResultSheet(prev => ({ ...prev, visible: false }))}
      >
        <View style={styles.sheetContent}>
          <Icon
            name={resultSheet.success ? 'check_circle' : 'error'}
            size={MS(48)}
            color={resultSheet.success ? LightTheme.success : LightTheme.error}
          />
          <Text style={styles.sheetMessage}>{resultSheet.message}</Text>
          <CommonButton
            title={resultSheet.success ? 'Done' : 'Retry'}
            onPress={() => {
              setResultSheet(prev => ({ ...prev, visible: false }));
              if (!resultSheet.success) {
                handleRecharge();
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
  balanceCard: {
    backgroundColor: LightTheme.primary,
    borderRadius: MS(16),
    padding: MS(20),
    marginBottom: VS(16),
  },
  balanceLabel: {
    fontFamily: Fonts.medium,
    fontSize: MS(13),
    color: '#DBEAFE',
  },
  balanceValue: {
    marginTop: VS(4),
    fontFamily: Fonts.bold,
    fontSize: MS(32),
    fontWeight: '700',
    color: LightTheme.onPrimary,
  },
  balanceSub: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: '#DBEAFE',
  },
  rechargeCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(20),
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: LightTheme.onSurface,
    marginBottom: VS(10),
  },
  offerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(6),
    backgroundColor: LightTheme.primarySoft,
    borderRadius: MS(8),
    paddingHorizontal: HS(10),
    paddingVertical: VS(7),
    marginBottom: VS(12),
  },
  offerStripText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.primary,
  },
  presetRow: {
    flexDirection: 'row',
    gap: HS(8),
    marginBottom: VS(14),
  },
  presetChip: {
    flex: 1,
    paddingVertical: VS(8),
    borderRadius: MS(10),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: LightTheme.primarySoft,
    borderColor: LightTheme.primary,
  },
  presetText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    color: LightTheme.onSurface,
  },
  presetTextActive: {
    color: LightTheme.primary,
  },
  offerPreview: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: LightTheme.success,
    marginBottom: VS(12),
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    padding: MS(14),
    borderRadius: MS(12),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(10),
  },
  txLeft: { flex: 1, marginRight: HS(10) },
  txDesc: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  txDate: {
    marginTop: VS(3),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  txAmount: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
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
  sheetBtn: {
    width: '100%',
    marginTop: VS(20),
  },
});

export default Wallet;
