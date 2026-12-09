import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, getList } from '../../../ApiClient/ApiClient';
import { NotificationItem } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

const Notifications: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const loadNotifications = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await getList<NotificationItem>(
        ENDPOINTS.CUSTOMER_NOTIFICATIONS,
      );
      if (isMountedRef.current) {
        setItems(res.items);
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
    loadNotifications();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadNotifications]);

  if (loading && items === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Notifications" showBack />
        <Loader message="Loading notifications..." />
      </SafeAreaView>
    );
  }

  const list = items ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Notifications" showBack />

      {error ? (
        <ErrorState message={error} onRetry={loadNotifications} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {list.length === 0 ? (
            <EmptyState title="No notifications yet" />
          ) : (
            list.map(item => (
              <View
                key={item.id}
                style={[styles.card, item.readAt === null && styles.unreadCard]}
              >
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.body}>{item.body}</Text>
                <Text style={styles.time}>{item.createdAt}</Text>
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
