import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { extractErrorMessage, get, patch } from '../../../ApiClient/ApiClient';
import { UpdateProfileRequest, UserProfile } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import InputComponent from '../../../Components/InputComponents/InputComponent';
import Loader from '../../../Components/Loader/Loader';
import { updateUser } from '../../../Hooks/Redux/Auth';
import { RootState } from '../../../Hooks/Redux/Store';
import { useLocationPermission } from '../../../Hooks/useLocationPermission';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';

const Profile: React.FC = () => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const locationPerm = useLocationPermission();

  const [name, setName] = useState(user?.name ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [instructions, setInstructions] = useState(
    user?.deliveryInstructions ?? '',
  );
  const [lat, setLat] = useState<number | null>(user?.lat ?? null);
  const [lng, setLng] = useState<number | null>(user?.lng ?? null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isMountedRef = useRef(true);

  const loadProfile = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const profile = await get<UserProfile>(ENDPOINTS.CUSTOMER_PROFILE);
      dispatch(updateUser(profile));
      if (isMountedRef.current) {
        setName(profile.name ?? '');
        setAddress(profile.address ?? '');
        setInstructions(profile.deliveryInstructions ?? '');
        setLat(profile.lat);
        setLng(profile.lng);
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
  }, [dispatch]);

  useEffect(() => {
    isMountedRef.current = true;
    loadProfile();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadProfile]);

  const handlePinLocation = async () => {
    const pos = await locationPerm.getCurrentPosition();
    if (pos) {
      setLat(pos.lat);
      setLng(pos.lng);
      Toast('GPS coordinates captured');
      return;
    }
    if (locationPerm.status === 'blocked' || locationPerm.status === 'gps_off') {
      Alert.alert(
        locationPerm.status === 'gps_off' ? 'Location is off' : 'Permission blocked',
        locationPerm.status === 'gps_off'
          ? 'Turn on GPS in Settings to pin your current location.'
          : 'Enable Location permission in Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open settings', onPress: locationPerm.openSettings },
        ],
      );
    } else {
      Toast('Location permission denied');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: UpdateProfileRequest = {
        name: name.trim(),
        address: address.trim(),
        deliveryInstructions: instructions.trim() || null,
        ...(lat !== null && lng !== null ? { lat, lng } : {}),
      };
      const updated = await patch<UserProfile>(
        ENDPOINTS.CUSTOMER_PROFILE,
        payload,
      );
      dispatch(updateUser(updated));
      Toast('Profile updated');
    } catch (err) {
      Alert.alert('Save failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Header title="Profile & Address" showBack />
        <Loader message="Loading profile..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Profile & Address" showBack />

      {error ? (
        <ErrorState message={error} onRetry={loadProfile} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <InputComponent
            label="Full Name"
            value={name}
            onChangeText={setName}
          />
          <InputComponent
            label="Delivery Address"
            value={address}
            onChangeText={setAddress}
            multiline
          />
          <InputComponent
            label="Delivery Instructions"
            placeholder="e.g. Ring bell once / Leave in bag"
            value={instructions}
            onChangeText={setInstructions}
          />

          <View style={styles.pinCard}>
            <View style={styles.pinInfo}>
              <Text style={styles.pinTitle}>Delivery Pin</Text>
              <Text style={styles.pinSub}>
                {lat !== null && lng !== null
                  ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
                  : 'No coordinates pinned yet'}
              </Text>
            </View>
            <CommonButton
              title="Use my current location"
              variant="outline"
              onPress={handlePinLocation}
            />
          </View>

          <CommonButton
            title="Save Changes"
            onPress={handleSave}
            loading={saving}
            style={styles.saveBtn}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  pinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LightTheme.surface,
    padding: MS(14),
    borderRadius: MS(12),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginTop: VS(6),
  },
  pinInfo: { flex: 1, marginRight: HS(12) },
  pinTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  pinSub: {
    marginTop: VS(2),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  saveBtn: { marginTop: VS(20) },
});

export default Profile;
