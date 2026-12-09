import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RazorpayCheckout from 'react-native-razorpay';
import { useSelector } from 'react-redux';
import { get, post } from '../../../ApiClient/ApiClient';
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
import {
  CartPreviewResponse,
  OfferBanner,
  WalletTransaction,
} from '../../Utils/Types';

const PRESET_AMOUNTS = [500, 1000, 2000, 3000];

const MOCK_TXNS: WalletTransaction[] = [
  {
    id: 'tx_1',
    type: 'debit',
    amount: 60,
    description: 'Morning Delivery (1× Cow Milk)',
    createdAt: 'Today, 6:18 AM IST',
  },
  {
    id: 'tx_2',
    type: 'credit',
    amount: 500,
    description: 'Wallet Recharge via Razorpay',
    createdAt: 'Yesterday, 7:45 PM IST',
  },
];

const Wallet: React.FC = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const [balance, setBalance] = useState<number>(user?.walletBalance ?? 420);
  const [amount, setAmount] = useState<string>('2000');
  const [loading, setLoading] = useState(true);
  const [recharging, setRecharging] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transactions, setTransactions] =
    useState<WalletTransaction[]>(MOCK_TXNS);
  const [offerBanner, setOfferBanner] = useState<OfferBanner | null>({
    id: 3,
    title: '5% recharge bonus',
    type: 'recharge_bonus',
    displayText: '5% bonus on ₹2,000+ (up to ₹200)',
  });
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

  useEffect(() => {
    const unsub = NetInfo.addEventListener(state => {
      setIsOnline(
        Boolean(state.isConnected && state.isInternetReachable !== false),
      );
    });
    return () => unsub();
  }, []);

  const loadWallet = useCallback(async () => {
    setError(null);
    try {
      const [walletRes, homeRes] = await Promise.allSettled([
        get<{
          data?: { balancePaise?: number; transactions?: WalletTransaction[] };
          balancePaise?: number;
        }>(ENDPOINTS.WALLET),
        get<{ data?: { offers?: OfferBanner[] }; offers?: OfferBanner[] }>(
          ENDPOINTS.HOME,
        ),
      ]);

      if (walletRes.status === 'fulfilled') {
        const w = walletRes.value?.data ?? walletRes.value;
        if (typeof w?.balancePaise === 'number') {
          setBalance(Math.round(w.balancePaise / 100));
        }
        if (
          'transactions' in w &&
          Array.isArray(w.transactions) &&
          w.transactions.length > 0
        ) {
          setTransactions(w.transactions);
        }
      }

      if (homeRes.status === 'fulfilled') {
        const offers = homeRes.value?.data?.offers ?? homeRes.value?.offers;
        const rechargeOffer = offers?.find(o => o.type === 'recharge_bonus');
        if (rechargeOffer) {
          setOfferBanner(rechargeOffer);
        }
      }
    } catch {
      // Fallback to cached values
    } finally {
      setLoading(false);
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
        const res = await post<{
          data?: CartPreviewResponse;
        } & Partial<CartPreviewResponse>>(ENDPOINTS.CART_PREVIEW, {
          lines: [{ type: 'recharge', amountPaise }],
        });
        const preview = res?.data ?? res;
        setPreviewBonusPaise(preview?.bonusPaise ?? 0);
      } catch {
        // Fallback local estimate
        setPreviewBonusPaise(
          numericAmount >= 2000 ? Math.min(20000, Math.round(amountPaise * 0.05)) : 0,
        );
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [amountPaise, isOnline, numericAmount]);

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
      const res = await post<{
        data?: {
          paymentId: number | string;
          orderId: string;
          amountPaise: number;
          keyId: string;
        };
        paymentId?: number | string;
        orderId?: string;
        amountPaise?: number;
        keyId?: string;
      }>(ENDPOINTS.CART_CHECKOUT, {
        lines: [{ type: 'recharge', amountPaise }],
        expectedPayablePaise: amountPaise,
      });

      const order = res?.data ?? res;
      if (!order?.orderId || !order?.keyId) {
        throw new Error('Unable to start recharge checkout');
      }

      const paymentData = await RazorpayCheckout.open({
        description: 'MorningPail Wallet Recharge',
        currency: 'INR',
        key: order.keyId,
        amount: order.amountPaise ?? amountPaise,
        name: 'MorningPail',
        order_id: order.orderId,
        prefill: {
          contact: user?.phone ?? '',
          name: user?.name ?? 'MorningPail Customer',
        },
        theme: { color: LightTheme.primary },
      });

      const verifyRes = await post<{
        data?: { walletCreditPaise?: number };
        walletCreditPaise?: number;
      }>(ENDPOINTS.PAYMENT_VERIFY, {
        paymentId: order.paymentId,
        razorpayOrderId: paymentData.razorpay_order_id,
        razorpayPaymentId: paymentData.razorpay_payment_id,
        razorpaySignature: paymentData.razorpay_signature,
      });

      const creditedPaise =
        verifyRes?.data?.walletCreditPaise ??
        verifyRes?.walletCreditPaise ??
        amountPaise + previewBonusPaise;
      const creditedRupees = Math.round(creditedPaise / 100);

      setBalance(b => b + creditedRupees);
      setTransactions(prev => [
        {
          id: `tx_${Date.now()}`,
          type: 'credit',
          amount: creditedRupees,
          description:
            previewBonusPaise > 0
              ? `Recharge ₹${numericAmount} + ${formatRupeesFromPaise(
                  previewBonusPaise,
                )} Bonus`
              : 'Wallet Recharge',
          createdAt: 'Just now',
        },
        ...prev,
      ]);
      setResultSheet({
        visible: true,
        success: true,
        title: 'Recharge Successful',
        message: `Wallet credited ${formatRupeesFromPaise(creditedPaise)}`,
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
          message:
            errObj?.description ?? 'Payment could not be completed. Please retry.',
        });
      }
    } finally {
      setRecharging(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Wallet" showConsumerActions />
        <Loader message="Loading wallet..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Wallet" showConsumerActions />

      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Icon
            name="wifi-off"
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
            <Text style={styles.balanceValue}>₹{balance}</Text>
            <Text style={styles.balanceSub}>
              Auto-deducted daily after 7:00 AM delivery
            </Text>
          </View>

          <View style={styles.rechargeCard}>
            <Text style={styles.sectionTitle}>Add Money</Text>
            {offerBanner ? (
              <View style={styles.offerStrip}>
                <Icon
                  name="gift-outline"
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
          {transactions.length === 0 ? (
            <EmptyState title="No transactions yet" />
          ) : (
            transactions.map(tx => (
              <View key={tx.id} style={styles.txRow}>
                <View style={styles.txLeft}>
                  <Text style={styles.txDesc}>{tx.description}</Text>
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
                  {tx.type === 'credit' ? '+' : '−'}₹{tx.amount}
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
            name={resultSheet.success ? 'check-circle' : 'alert-circle'}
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
