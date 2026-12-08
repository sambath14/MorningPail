import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { get } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import EmptyState from '../../../Components/EmptyState/EmptyState';
import Header from '../../../Components/Header/Header';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { NotificationItem } from '../../Utils/Types';

const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n_1',
    title: 'Delivered at 6:18 AM IST',
    body: '2x A2 Desi Cow Milk was placed in your insulated bag.',
    createdAt: 'Today, 6:18 AM',
    read: false,
    type: 'delivery',
  },
  {
    id: 'n_2',
    title: 'Low Wallet Balance',
    body: 'Your wallet covers less than 2 days. Recharge to avoid missed deliveries.',
    createdAt: 'Yesterday, 7:30 PM',
    read: false,
    type: 'wallet',
  },
];

const Notifications: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[]>(MOCK_NOTIFICATIONS);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await get<NotificationItem[]>(ENDPOINTS.NOTIFICATIONS);
        if (Array.isArray(data) && data.length > 0) {
          setItems(data);
        }
      } catch {
        // Keep mock notifications
      }
    };
    load();
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Notifications" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {items.length === 0 ? (
          <EmptyState title="No notifications yet" />
        ) : (
          items.map(item => (
            <View
              key={item.id}
              style={[styles.card, !item.read && styles.unreadCard]}
            >
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
              <Text style={styles.time}>{item.createdAt}</Text>
            </View>
          ))
        )}
      </ScrollView>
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
