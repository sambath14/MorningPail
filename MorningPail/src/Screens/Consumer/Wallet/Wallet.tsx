import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import Header from '../../../Components/Header/Header';
import InputComponent from '../../../Components/InputComponents/InputComponent';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { WalletTransaction } from '../../Utils/Types';

const PRESET_AMOUNTS = [250, 500, 1000, 2000];

const MOCK_TXNS: WalletTransaction[] = [
  {
    id: 'tx_1',
    type: 'debit',
    amount: 84,
    description: 'Morning Delivery (2x A2 Cow Milk)',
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
  const [amount, setAmount] = useState<string>('500');
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] =
    useState<WalletTransaction[]>(MOCK_TXNS);

  const numericAmount = Number(amount) || 0;
  const bonus = numericAmount >= 1000 ? 50 : numericAmount >= 500 ? 20 : 0;

  const handleRecharge = async () => {
    if (numericAmount < 100) {
      Toast('Minimum recharge is ₹100');
      return;
    }
    setLoading(true);
    try {
      await post(ENDPOINTS.WALLET_RECHARGE, { amount: numericAmount });
    } catch {
      // Mock recharge fallback
    } finally {
      setLoading(false);
    }
    const credited = numericAmount + bonus;
    setBalance(b => b + credited);
    setTransactions(prev => [
      {
        id: `tx_${Date.now()}`,
        type: 'credit',
        amount: credited,
        description:
          bonus > 0
            ? `Recharge ₹${numericAmount} + ₹${bonus} Offer`
            : `Wallet Recharge`,
        createdAt: 'Just now',
      },
      ...prev,
    ]);
    Toast(`₹${credited} added to wallet`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Wallet" showConsumerActions />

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

          {bonus > 0 ? (
            <Text style={styles.offerPreview}>
              Offer applied: +₹{bonus} instant cashback on ₹{numericAmount}
            </Text>
          ) : null}

          <CommonButton
            title={`Recharge ₹${numericAmount}`}
            onPress={handleRecharge}
            loading={loading}
          />
        </View>

        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        {transactions.map(tx => (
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
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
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
    marginBottom: VS(12),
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
});

export default Wallet;
