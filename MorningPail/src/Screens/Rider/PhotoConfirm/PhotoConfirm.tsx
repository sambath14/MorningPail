import React, { useRef } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Header from '../../../Components/Header/Header';
import { enqueueOfflineAction } from '../../../Hooks/OfflineQueue';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

type PhotoConfirmRouteParams = RootStackParamList['PhotoConfirm'] & {
  gpsTime?: string;
};

const PhotoConfirm: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<RouteProp<{ PhotoConfirm: PhotoConfirmRouteParams }, 'PhotoConfirm'>>();
  const stopId = route.params?.stopId ?? '';
  const photoUri = route.params?.photoUri ?? '';
  const latitude = route.params?.latitude;
  const longitude = route.params?.longitude;
  const gpsTime = route.params?.gpsTime;
  const submittedRef = useRef(false);

  const capturedTime = gpsTime ?? new Date().toISOString();
  const formattedTime = new Date(capturedTime).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  const handleUsePhoto = () => {
    if (submittedRef.current) {
      return;
    }
    submittedRef.current = true;

    enqueueOfflineAction({
      stopId,
      action: 'delivered',
      photoUri,
      latitude,
      longitude,
      gpsTime: capturedTime,
    });
    Toast('Delivery saved to offline queue');
    navigation.navigate('RiderRoute');
  };

  const isLocalUri =
    photoUri.startsWith('file://') ||
    photoUri.startsWith('content://') ||
    photoUri.startsWith('/');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Confirm Delivery Proof" showBack dark />

      <View style={styles.content}>
        <View style={styles.previewBox}>
          {isLocalUri ? (
            <Image
              source={{ uri: photoUri }}
              style={styles.previewImage}
              resizeMode="cover"
            />
          ) : (
            <>
              <Icon
                name="camera-check-outline"
                size={MS(56)}
                color={DarkTheme.success}
              />
              <Text style={styles.previewTitle}>Photo Proof Captured</Text>
              <Text style={styles.previewPath} numberOfLines={2}>
                {photoUri}
              </Text>
            </>
          )}
        </View>

        {/* Coordinates + Time Chip */}
        <View style={styles.coordChip}>
          <Icon
            name="map-marker-check"
            size={MS(18)}
            color={DarkTheme.success}
          />
          <Text style={styles.coordChipText}>
            {latitude !== undefined && longitude !== undefined
              ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
              : 'Location recorded'}{' '}
            • {formattedTime}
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
        <TouchableOpacity style={styles.confirmBtn} onPress={handleUsePhoto}>
          <Text style={styles.confirmText}>Use photo</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  content: { flex: 1, padding: HS(16), justifyContent: 'center' },
  previewBox: {
    height: VS(260),
    borderRadius: MS(16),
    backgroundColor: DarkTheme.surface,
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: VS(16),
  },
  previewImage: {
    width: '100%',
    height: '100%',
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
    paddingHorizontal: HS(16),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: DarkTheme.onSurfaceVariant,
    textAlign: 'center',
  },
  coordChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: HS(8),
    backgroundColor: DarkTheme.surfaceVariant,
    borderRadius: MS(999),
    paddingHorizontal: HS(14),
    paddingVertical: VS(8),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
  },
  coordChipText: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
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
