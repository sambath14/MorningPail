import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { RiderProgressResponse } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

const RiderProgress: React.FC = () => {
  const [data, setData] = useState<RiderProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await get<RiderProgressResponse>(ENDPOINTS.RIDER_PROGRESS);
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err) || 'Failed to load rider progress');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const streak = data?.streaks ?? data?.streak;
  const milestones = data?.milestones ?? [];
  const leaderboard = data?.leaderboard ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Progress & Streaks" dark />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={DarkTheme.primary} />
        </View>
      ) : error && !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadProgress()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadProgress(true)} />
          }
        >
          <View style={styles.streakRow}>
            <View style={styles.streakCard}>
              <Text style={styles.streakNum}>{streak?.currentStreakDays ?? 0}d</Text>
              <Text style={styles.streakLabel}>Current Streak</Text>
            </View>
            <View style={styles.streakCard}>
              <Text style={styles.streakNum}>{streak?.earlyFinishesCount ?? 0}</Text>
              <Text style={styles.streakLabel}>Early Finishes</Text>
            </View>
            <View style={styles.streakCard}>
              <Text style={styles.streakNum}>#{data?.currentRiderRank ?? '—'}</Text>
              <Text style={styles.streakLabel}>Leaderboard Rank</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Date Milestones</Text>
            {milestones.length === 0 ? (
              <Text style={styles.emptyText}>No delivery history yet.</Text>
            ) : (
              milestones.map((m) => (
                <View key={m.date} style={styles.rowItem}>
                  <View>
                    <Text style={styles.rowTitle}>{m.date}</Text>
                    <Text style={styles.rowSub}>
                      {m.deliveredCount} / {m.totalStops} delivered
                      {m.completedAtIst ? ` · Done at ${m.completedAtIst} IST` : ''}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: m.finishedEarly
                          ? DarkTheme.primarySoft
                          : DarkTheme.surfaceVariant,
                      },
                    ]}
                  >
                    <Text style={styles.badgeText}>
                      {m.milestoneTitle ?? m.milestoneLabel}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Early-Finish Leaderboard</Text>
            {leaderboard.length === 0 ? (
              <Text style={styles.emptyText}>No leaderboard entries yet.</Text>
            ) : (
              leaderboard.map((entry) => (
                <View key={entry.riderId} style={styles.rowItem}>
                  <Text style={styles.rowTitle}>
                    #{entry.rank} {entry.riderName}
                  </Text>
                  <Text style={styles.rowSub}>
                    {entry.earlyFinishesCount} early · {entry.currentStreakDays}d streak
                  </Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: HS(24) },
  errorText: { fontFamily: Fonts.medium, fontSize: MS(14), color: DarkTheme.error, marginBottom: VS(10) },
  retryBtn: { backgroundColor: DarkTheme.primary, paddingHorizontal: HS(16), paddingVertical: VS(8), borderRadius: MS(8) },
  retryText: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: DarkTheme.onPrimary },
  content: { padding: HS(16), gap: VS(14) },
  streakRow: { flexDirection: 'row', gap: HS(10) },
  streakCard: {
    flex: 1,
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: HS(12),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    alignItems: 'center',
  },
  streakNum: { fontFamily: Fonts.bold, fontSize: MS(20), color: DarkTheme.primary },
  streakLabel: { fontFamily: Fonts.medium, fontSize: MS(11), color: DarkTheme.outline, marginTop: VS(2) },
  card: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: HS(14),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    gap: VS(10),
  },
  cardTitle: { fontFamily: Fonts.bold, fontSize: MS(14), color: DarkTheme.onSurface },
  emptyText: { fontFamily: Fonts.regular, fontSize: MS(13), color: DarkTheme.outline },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: VS(6),
    borderBottomWidth: 1,
    borderBottomColor: DarkTheme.outlineVariant,
  },
  rowTitle: { fontFamily: Fonts.semiBold, fontSize: MS(13), color: DarkTheme.onSurface },
  rowSub: { fontFamily: Fonts.regular, fontSize: MS(12), color: DarkTheme.outline },
  badge: { paddingHorizontal: HS(8), paddingVertical: VS(4), borderRadius: MS(8) },
  badgeText: { fontFamily: Fonts.semiBold, fontSize: MS(11), color: DarkTheme.onSurface },
});

export default RiderProgress;
