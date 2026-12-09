import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, get } from '../../../ApiClient/ApiClient';
import { NotificationItem } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import Loader from '../../../Components/Loader/Loader';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';

interface NormalizedNotification extends NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  isRead: boolean;
}

type ApiRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is ApiRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asText = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const normalizeNotification = (value: unknown): NormalizedNotification => {
  const item = isRecord(value) ? value : {};
  const id = asText(item.id ?? item._id);
  const isRead =
    item.isRead === true ||
    item.read === true ||
    (typeof item.readAt === 'string' && item.readAt.length > 0);
  const readAt =
    typeof item.readAt === 'string'
      ? item.readAt
      : isRead
        ? asText(item.createdAt ?? item.created_at) || null
        : null;

  return {
    id,
    title: asText(item.title, asText(item.type, 'Notification')),
    body: asText(item.body ?? item.message),
    type: asText(item.type),
    readAt,
    createdAt: asText(item.createdAt ?? item.created_at),
    isRead,
  };
};

const normalizeNotifications = (
  response: unknown,
): NormalizedNotification[] => {
  let value = response;
  for (let depth = 0; depth < 6; depth += 1) {
    if (Array.isArray(value)) {
      return value.map(normalizeNotification);
    }
    if (!isRecord(value)) {
      return [];
    }
    const collection =
      value.notifications ?? value.items ?? value.results ?? value.data;
    if (collection === undefined) {
      return [];
    }
    value = collection;
  }
  return [];
};

const formatTimestamp = (value?: string): string => {
  if (!value) {
    return 'Date unavailable';
  }
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime())
    ? 'Date unavailable'
    : timestamp.toLocaleString();
};

const Notifications: React.FC = () => {
  const [items, setItems] = useState<NormalizedNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const loadNotifications = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const response = await get<unknown>(ENDPOINTS.CUSTOMER_NOTIFICATIONS);
      if (isMountedRef.current) {
        setItems(normalizeNotifications(response));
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
            items.map((item, index) => (
              <View
                key={item.id || `notification-${index}`}
                style={[styles.card, !item.isRead && styles.unreadCard]}
              >
                <Text style={styles.title}>
                  {item.title ?? 'Notification'}
                </Text>
                <Text style={styles.body}>{item.body ?? ''}</Text>
                <Text style={styles.time}>
                  {formatTimestamp(item.createdAt)}
                </Text>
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
