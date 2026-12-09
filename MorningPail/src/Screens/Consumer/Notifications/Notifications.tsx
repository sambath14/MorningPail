import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { NotificationItem } from '../../Utils/Types';

const Notifications: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await get<
        NotificationItem[] | { items?: NotificationItem[] }
      >(ENDPOINTS.NOTIFICATIONS);
      const list = Array.isArray(data) ? data : data?.items ?? [];
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Notifications" showBack />
        <Loader message="Loading notifications..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Notifications" showBack />

      {error ? (
        <ErrorState message={error} onRetry={loadNotifications} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {items.length === 0 ? (
            <EmptyState title="No notifications yet" />
          ) : (
            items.map(item => (
              <View
                key={String(item?.id ?? Math.random())}
                style={[styles.card, !item?.read && styles.unreadCard]}
              >
                <Text style={styles.title}>{item?.title ?? 'Notification'}</Text>
                <Text style={styles.body}>{item?.body ?? ''}</Text>
                <Text style={styles.time}>{item?.createdAt ?? ''}</Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  card: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(12),
    padding: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(10),
  },
  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: LightTheme.primary,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  body: {
    marginTop: VS(4),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
    lineHeight: MS(18),
  },
  time: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(11),
    color: LightTheme.outline,
  },
});

export default Notifications;
