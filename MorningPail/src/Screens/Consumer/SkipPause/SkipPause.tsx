import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { extractErrorMessage, post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import Header from '../../../Components/Header/Header';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const NEXT_10_DAYS = Array.from({ length: 10 }, (_, i) => {
  const d = new Date(Date.now() + (i + 1) * 86400000);
  return {
    iso: d.toISOString().slice(0, 10),
    label: d.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
  };
});

const SkipPause: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'SkipPause'>>();
  const subscriptionId = route.params?.subscriptionId ?? '';

  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const toggleDate = (iso: string) => {
    setSelectedDates(prev =>
      prev.includes(iso) ? prev.filter(d => d !== iso) : [...prev, iso],
    );
  };

  const handleSave = async () => {
    if (selectedDates.length === 0) {
      Toast('Select at least one date');
      return;
    }
    setSaving(true);
    try {
      await post(ENDPOINTS.CUSTOMER_SUBSCRIPTION_SKIP(subscriptionId), {
        dates: selectedDates,
      });
      Toast(`Skipped ${selectedDates.length} delivery date(s)`);
      navigation.goBack();
    } catch (err) {
      Alert.alert('Skip failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Skip or Pause" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.subtitle}>
          Select dates to skip delivery (must be updated before 8:00 PM IST).
        </Text>

        <View style={styles.list}>
          {NEXT_10_DAYS.map(day => {
            const active = selectedDates.includes(day.iso);
            return (
              <TouchableOpacity
                key={day.iso}
                style={[styles.dateRow, active && styles.dateRowActive]}
                onPress={() => toggleDate(day.iso)}
              >
                <Text
                  style={[styles.dateText, active && styles.dateTextActive]}
                >
                  {day.label}
                </Text>
                <Text style={styles.statusText}>
                  {active ? 'Will Skip' : 'Scheduled'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <CommonButton
          title={`Confirm Skip (${selectedDates.length})`}
          onPress={handleSave}
          loading={saving}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
    marginBottom: VS(14),
  },
  list: { gap: VS(10) },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    padding: MS(14),
    borderRadius: MS(12),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  dateRowActive: {
    backgroundColor: LightTheme.warningContainer,
    borderColor: LightTheme.warningBright,
  },
  dateText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  dateTextActive: {
    color: LightTheme.onWarningContainer,
  },
  statusText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  footer: {
    padding: HS(16),
    backgroundColor: LightTheme.surface,
    borderTopWidth: 1,
    borderTopColor: LightTheme.outlineVariant,
  },
});

export default SkipPause;
