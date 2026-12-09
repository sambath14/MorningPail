import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../../../Components/Icon/Icon';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { StreakResponse } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import StatusBadge from '../../../Components/StatusBadge/StatusBadge';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { formatRupeesFromPaise } from '../../Utils/Pricing';

const Rewards: React.FC = () => {
  const [streak, setStreak] = useState<StreakResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const loadStreak = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await get<StreakResponse>(ENDPOINTS.STREAK);
      if (isMountedRef.current) {
        setStreak(data);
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
    isMountedRef.current = true;
    loadStreak();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadStreak]);

  if (loading && streak === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Rewards & Streak" showBack />
        <Loader message="Loading streak..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Rewards & Streak" showBack />

      {error || !streak ? (
        <ErrorState
          message={error ?? 'Unable to load rewards'}
          onRetry={loadStreak}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.heroCard}>
            <Icon
              name="local_fire_department"
              size={MS(42)}
              color="#F59E0B"
            />
            <Text style={styles.streakCount}>{streak.current} Days</Text>
            <Text style={styles.streakSub}>
              Longest streak: {streak.longest} days
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Milestones</Text>
          {streak.milestones.length === 0 ? (
            <EmptyState title="No milestones configured" />
          ) : (
            streak.milestones.map(m => {
              const unlocked = streak.current >= m.days;
              return (
                <View key={m.days} style={styles.milestoneCard}>
                  <View>
                    <Text style={styles.mTitle}>{m.title}</Text>
                    <Text style={styles.mReward}>
                      {formatRupeesFromPaise(m.bonusPaise)} bonus
                    </Text>
                  </View>
                  <StatusBadge
                    label={unlocked ? 'Unlocked' : 'In Progress'}
                    variant={unlocked ? 'success' : 'neutral'}
                  />
                </View>
              );
            })
          )}
        </ScrollView>
      )}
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
