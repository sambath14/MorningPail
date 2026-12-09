import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { extractErrorMessage, get, patch } from '../../../ApiClient/ApiClient';
import { UpdateProfileRequest } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import ErrorState from '../../../Components/ErrorState/ErrorState';
import Header from '../../../Components/Header/Header';
import InputComponent from '../../../Components/InputComponents/InputComponent';
import Loader from '../../../Components/Loader/Loader';
import { updateUser } from '../../../Hooks/Redux/Auth';
import { RootState } from '../../../Hooks/Redux/Store';
import { User } from '../../Utils/Types';
import { useLocationPermission } from '../../../Hooks/useLocationPermission';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';

type ApiRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is ApiRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const firstString = (...values: unknown[]): string | null => {
  const value = values.find(item => typeof item === 'string');
  return typeof value === 'string' ? value : null;
};

const firstCoordinate = (...values: unknown[]): number | null => {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return null;
};

const getAddressRecord = (record: ApiRecord): ApiRecord | undefined => {
  if (isRecord(record.address)) {
    return record.address;
  }
  const addresses = Array.isArray(record.addresses)
    ? record.addresses.filter(isRecord)
    : [];
  return (
    addresses.find(
      address =>
        address.isDefault === true ||
        address.is_default === true ||
        address.default === true,
    ) ?? addresses[0]
  );
};

const getProfileRecord = (response: unknown): ApiRecord | undefined => {
  let value = response;
  for (let depth = 0; depth < 5; depth += 1) {
    if (!isRecord(value)) {
      return undefined;
    }
    const wrapped =
      value.data ?? value.profile ?? value.user ?? value.customer;
    if (wrapped !== undefined) {
      value = wrapped;
      continue;
    }
    return value;
  }
  return undefined;
};

const normalizeProfile = (response: unknown, fallback?: User | null): User => {
  const record = getProfileRecord(response) ?? {};
  const addressRecord = getAddressRecord(record);
  const coordinates = isRecord(record.coordinates)
    ? record.coordinates
    : isRecord(record.location)
      ? record.location
      : isRecord(addressRecord?.coordinates)
        ? addressRecord.coordinates
        : isRecord(addressRecord?.location)
          ? addressRecord.location
          : undefined;
  const addressParts = [
    firstString(
      addressRecord?.line1,
      addressRecord?.line_1,
      addressRecord?.addressLine1,
      addressRecord?.street,
    ),
    firstString(
      addressRecord?.line2,
      addressRecord?.line_2,
      addressRecord?.addressLine2,
    ),
    firstString(addressRecord?.landmark),
    firstString(addressRecord?.city),
    firstString(
      addressRecord?.pincode,
      addressRecord?.postalCode,
      addressRecord?.postal_code,
    ),
  ].filter((part): part is string => Boolean(part));
  const address =
    typeof record.address === 'string'
      ? record.address
      : record.address === null && !addressRecord
        ? null
      : addressParts.length > 0
        ? addressParts.join(', ')
        : fallback?.address ?? null;

  return {
    id: firstString(record.id, record._id) ?? fallback?.id ?? '',
    role:
      firstString(record.role) === 'rider' || firstString(record.role) === 'admin'
        ? (record.role as User['role'])
        : fallback?.role ?? 'customer',
    name:
      firstString(record.name, record.fullName, record.displayName) ??
      fallback?.name ??
      '',
    phone:
      firstString(record.phone, record.phoneNumber) ??
      fallback?.phone ??
      null,
    email: firstString(record.email) ?? fallback?.email ?? null,
    address,
    lat:
      firstCoordinate(
        record.lat,
        record.latitude,
        coordinates?.lat,
        coordinates?.latitude,
        addressRecord?.lat,
        addressRecord?.latitude,
      ) ??
      fallback?.lat ??
      null,
    lng:
      firstCoordinate(
        record.lng,
        record.longitude,
        coordinates?.lng,
        coordinates?.longitude,
        addressRecord?.lng,
        addressRecord?.longitude,
      ) ??
      fallback?.lng ??
      null,
    deliveryInstructions:
      firstString(
        record.deliveryInstructions,
        record.instructions,
        addressRecord?.instructions,
      ) ??
      fallback?.deliveryInstructions ??
      null,
    locationConfirmed:
      typeof record.locationConfirmed === 'boolean'
        ? record.locationConfirmed
        : fallback?.locationConfirmed ?? false,
  };
};

const Profile: React.FC = () => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const userRef = useRef(user);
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

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const loadProfile = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const response = await get<unknown>(ENDPOINTS.CUSTOMER_PROFILE);
      const profile = normalizeProfile(response, userRef.current);
      if (isMountedRef.current) {
        dispatch(updateUser(profile));
      }
      if (isMountedRef.current) {
        setName(profile.name ?? '');
        setAddress(profile.address ?? '');
        setInstructions(profile.deliveryInstructions ?? '');
        setLat(profile.lat ?? null);
        setLng(profile.lng ?? null);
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
        name: String(name ?? '').trim(),
        address: String(address ?? '').trim(),
        deliveryInstructions: String(instructions ?? '').trim() || null,
        ...(lat !== null && lng !== null ? { lat, lng } : {}),
      };
      const response = await patch<unknown>(
        ENDPOINTS.CUSTOMER_PROFILE,
        payload,
      );
      const updated = normalizeProfile(
        response,
        {
          ...(user ?? normalizeProfile(null)),
          ...payload,
          lat: payload.lat ?? user?.lat ?? null,
          lng: payload.lng ?? user?.lng ?? null,
        },
      );
      if (isMountedRef.current) {
        dispatch(updateUser(updated));
        setName(updated.name ?? '');
        setAddress(updated.address ?? '');
        setInstructions(updated.deliveryInstructions ?? '');
        setLat(updated.lat ?? null);
        setLng(updated.lng ?? null);
        Toast('Profile updated');
      }
    } catch (err) {
      if (isMountedRef.current) {
        Alert.alert('Save failed', extractErrorMessage(err));
      }
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  };

  if (loading) {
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
          <View style={styles.profileSummary}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(String(name ?? '').trim().charAt(0) || 'C').toUpperCase()}
              </Text>
            </View>
            <View style={styles.profileDetails}>
              <Text style={styles.profileName}>{String(name ?? '') || 'Customer'}</Text>
              <Text style={styles.profileContact}>{String(user?.phone ?? 'Phone unavailable')}</Text>
              <Text style={styles.profileContact}>{String(user?.email ?? 'Email unavailable')}</Text>
            </View>
          </View>
          <InputComponent
            label="Full Name"
            value={String(name ?? '')}
            onChangeText={setName}
          />
          <InputComponent
            label="Delivery Address"
            value={String(address ?? '')}
            onChangeText={setAddress}
            multiline
          />
          <InputComponent
            label="Delivery Instructions"
            placeholder="e.g. Ring bell once / Leave in bag"
            value={String(instructions ?? '')}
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
  profileSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(12),
    padding: MS(14),
    marginBottom: VS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  avatar: {
    width: MS(44),
    height: MS(44),
    borderRadius: MS(22),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LightTheme.primarySoft,
    marginRight: HS(12),
  },
  avatarText: {
    fontFamily: Fonts.bold,
    fontSize: MS(18),
    color: LightTheme.primary,
  },
  profileDetails: { flex: 1 },
  profileName: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(15),
    color: LightTheme.onSurface,
  },
  profileContact: {
    marginTop: VS(2),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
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
