import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { extractErrorMessage, get, patch } from '../../../ApiClient/ApiClient';
import { RiderProfileResponse } from '../../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import Header from '../../../Components/Header/Header';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import { logout } from '../../../Hooks/Redux/Auth';
import { AppDispatch } from '../../../Hooks/Redux/Store';
import { DarkTheme, Fonts } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const RiderProfile: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch<AppDispatch>();

  const [profile, setProfile] = useState<RiderProfileResponse | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const data = await get<RiderProfileResponse>(ENDPOINTS.RIDER_PROFILE);
      setProfile(data);
      setName(data?.name ?? '');
      setEmail(data?.email ?? '');
      setVehicleNumber(data?.vehicleNumber ?? '');
    } catch (err) {
      Toast(extractErrorMessage(err) || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async () => {
    if (!name.trim()) {
      Toast('Name is required');
      return;
    }
    setSaving(true);
    try {
      const updated = await patch<RiderProfileResponse>(ENDPOINTS.RIDER_PROFILE, {
        name: name.trim(),
        email: email.trim() || null,
        vehicleNumber: vehicleNumber.trim() || null,
      });
      setProfile(updated);
      Toast('Profile updated');
    } catch (err) {
      Toast(extractErrorMessage(err) || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    setLogoutModal(false);
    dispatch(logout());
    navigation.reset({ index: 0, routes: [{ name: 'RoleSelect' }] });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Rider Profile" dark />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={DarkTheme.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.label}>Phone</Text>
            <Text style={styles.readOnly}>+91 {profile?.phone ?? '—'}</Text>

            <Text style={styles.label}>Zone / Hub</Text>
            <Text style={styles.readOnly}>{profile?.zone ?? 'Assigned Route'}</Text>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="Rider name"
              placeholderTextColor={DarkTheme.outline}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="rider@morningpail.in"
              placeholderTextColor={DarkTheme.outline}
            />

            <Text style={styles.label}>Vehicle Number</Text>
            <TextInput
              value={vehicleNumber}
              onChangeText={setVehicleNumber}
              style={styles.input}
              placeholder="KA-01-AB-1234"
              placeholderTextColor={DarkTheme.outline}
            />

            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={styles.saveBtn}
            >
              <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Profile'}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => setLogoutModal(true)}
            style={styles.logoutBtn}
          >
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      <ConfirmModal
        visible={logoutModal}
        title="Logout?"
        message="You will be returned to role selection."
        confirmLabel="Logout"
        danger
        onConfirm={handleLogout}
        onCancel={() => setLogoutModal(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DarkTheme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: HS(16), gap: VS(16) },
  card: {
    backgroundColor: DarkTheme.surface,
    borderRadius: MS(12),
    padding: HS(16),
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    gap: VS(8),
  },
  label: { fontFamily: Fonts.medium, fontSize: MS(12), color: DarkTheme.outline, marginTop: VS(4) },
  readOnly: { fontFamily: Fonts.semiBold, fontSize: MS(14), color: DarkTheme.onSurface },
  input: {
    borderWidth: 1,
    borderColor: DarkTheme.outlineVariant,
    borderRadius: MS(8),
    paddingHorizontal: HS(12),
    paddingVertical: VS(8),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: DarkTheme.onSurface,
  },
  saveBtn: {
    marginTop: VS(10),
    backgroundColor: DarkTheme.primary,
    paddingVertical: VS(12),
    borderRadius: MS(10),
    alignItems: 'center',
  },
  saveText: { fontFamily: Fonts.bold, fontSize: MS(14), color: DarkTheme.onPrimary },
  logoutBtn: {
    backgroundColor: DarkTheme.errorContainer,
    paddingVertical: VS(14),
    borderRadius: MS(12),
    alignItems: 'center',
  },
  logoutText: { fontFamily: Fonts.bold, fontSize: MS(15), color: DarkTheme.error },
});

export default RiderProfile;
