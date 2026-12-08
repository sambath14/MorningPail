import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSelector } from 'react-redux';
import Header from '../../../Components/Header/Header';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

const MILESTONES = [
  { days: 7, reward: '₹25 Wallet Cashback', unlocked: true },
  { days: 14, reward: '₹50 Wallet Cashback', unlocked: false },
  { days: 30, reward: 'Free 500 ml Bilona Ghee', unlocked: false },
];

const Rewards: React.FC = () => {
  const streakDays = useSelector(
    (state: RootState) => state.auth.user?.streakDays ?? 12,
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Rewards & Streak" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Icon name="fire" size={MS(42)} color="#F59E0B" />
          <Text style={styles.streakCount}>{streakDays} Days</Text>
          <Text style={styles.streakSub}>
            Consecutive morning dairy deliveries
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Milestones</Text>
        {MILESTONES.map(m => (
          <View key={m.days} style={styles.milestoneCard}>
            <View>
              <Text style={styles.mTitle}>{m.days}-Day Streak</Text>
              <Text style={styles.mReward}>{m.reward}</Text>
            </View>
            <StatusBadge
              label={m.unlocked ? 'Unlocked' : 'In Progress'}
              variant={m.unlocked ? 'success' : 'neutral'}
            />
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  heroCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(16),
    padding: MS(24),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(20),
  },
  streakCount: {
    marginTop: VS(8),
    fontFamily: Fonts.bold,
    fontSize: MS(28),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  streakSub: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: LightTheme.onBackground,
    marginBottom: VS(10),
  },
  milestoneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(12),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(10),
  },
  mTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    color: LightTheme.onSurface,
  },
  mReward: {
    marginTop: VS(2),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
});

export default Rewards;
