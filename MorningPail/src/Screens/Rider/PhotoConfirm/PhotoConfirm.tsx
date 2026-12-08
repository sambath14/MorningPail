import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Header from '../../../Components/Header/Header';
import { enqueueOfflineAction } from '../../../Hooks/OfflineQueue';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const PhotoConfirm: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'PhotoConfirm'>>();
  const { stopId, photoUri, latitude, longitude } = route.params;

  const handleConfirm = () => {
    enqueueOfflineAction({
      stopId,
      action: 'delivered',
      photoUri,
      latitude,
      longitude,
    });
    Toast('Delivery queued for sync');
    navigation.navigate('RiderRoute');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Confirm Delivery Proof" showBack dark />

      <View style={styles.content}>
        <View style={styles.previewBox}>
          <Icon
            name="camera-check-outline"
            size={MS(56)}
            color={DarkTheme.success}
          />
          <Text style={styles.previewTitle}>Photo Proof Captured</Text>
          <Text style={styles.previewPath} numberOfLines={2}>
            {photoUri}
          </Text>
        </View>

        <View style={styles.metaCard}>
          <Text style={styles.metaLabel}>GPS Coordinates</Text>
          <Text style={styles.metaVal}>
            {latitude && longitude
              ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
              : 'Captured (offline fallback)'}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.retakeBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.retakeText}>Retake</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm}>
          <Text style={styles.confirmText}>Confirm Delivered</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  content: { flex: 1, padding: HS(16), justifyContent: 'center' },
  previewBox: {
    height: VS(220),
    borderRadius: MS(16),
    backgroundColor: DarkTheme.surface,
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    padding: HS(20),
    marginBottom: VS(16),
  },
  previewTitle: {
    marginTop: VS(12),
    fontFamily: Fonts.bold,
    fontSize: MS(18),
    fontWeight: '700',
    color: DarkTheme.onSurface,
  },
  previewPath: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: DarkTheme.onSurfaceVariant,
    textAlign: 'center',
  },
  metaCard: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: MS(14),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
  },
  metaLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(12),
    color: DarkTheme.primary,
  },
  metaVal: {
    marginTop: VS(4),
    fontFamily: Fonts.medium,
    fontSize: MS(14),
    color: DarkTheme.onSurface,
  },
  footer: {
    flexDirection: 'row',
    gap: HS(12),
    padding: HS(16),
    backgroundColor: DarkTheme.surface,
    borderTopWidth: 1,
    borderTopColor: DarkTheme.outlineVariant,
  },
  retakeBtn: {
    flex: 1,
    height: VS(52),
    borderRadius: MS(14),
    backgroundColor: DarkTheme.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retakeText: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    color: DarkTheme.onSurface,
  },
  confirmBtn: {
    flex: 1.5,
    height: VS(52),
    borderRadius: MS(14),
    backgroundColor: DarkTheme.successBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export default PhotoConfirm;
