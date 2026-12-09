import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { extractErrorMessage, put } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import CommonButton from '../../../Components/CommonButton/CommonButton';
import Header from '../../../Components/Header/Header';
import InputComponent from '../../../Components/InputComponents/InputComponent';
import { updateUser } from '../../../Hooks/Redux/Auth';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { User } from '../../Utils/Types';

const Profile: React.FC = () => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);

  const [name, setName] = useState(user?.name ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [landmark, setLandmark] = useState(user?.landmark ?? '');
  const [instructions, setInstructions] = useState(
    user?.deliveryInstructions ?? '',
  );
  const [locationConfirmed, setLocationConfirmed] = useState(
    user?.locationConfirmed ?? true,
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user) {
      return;
    }
    setSaving(true);
    const updated: User = {
      ...user,
      name,
      address,
      landmark,
      deliveryInstructions: instructions,
      locationConfirmed,
    };
    try {
      await put(ENDPOINTS.PROFILE, updated);
      dispatch(updateUser(updated));
      Toast('Profile updated');
    } catch (err) {
      Alert.alert('Save failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Profile & Address" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        <InputComponent label="Full Name" value={name} onChangeText={setName} />
        <InputComponent
          label="Delivery Address"
          value={address}
          onChangeText={setAddress}
          multiline
        />
        <InputComponent
          label="Landmark"
          value={landmark}
          onChangeText={setLandmark}
        />
        <InputComponent
          label="Delivery Instructions"
          placeholder="e.g. Ring bell once / Leave in bag"
          value={instructions}
          onChangeText={setInstructions}
        />

        <View style={styles.switchRow}>
          <View style={styles.switchTextWrap}>
            <Text style={styles.switchTitle}>Location Pin Confirmed</Text>
            <Text style={styles.switchSub}>
              Helps our morning rider find your doorstep before 7 AM
            </Text>
          </View>
          <Switch
            value={locationConfirmed}
            onValueChange={setLocationConfirmed}
            trackColor={{ true: LightTheme.primary }}
          />
        </View>

        <CommonButton
          title="Save Changes"
          onPress={handleSave}
          loading={saving}
          style={styles.saveBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  switchRow: {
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
  switchTextWrap: { flex: 1, marginRight: HS(12) },
  switchTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  switchSub: {
    marginTop: VS(2),
    fontFamily: Fonts.regular,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  saveBtn: { marginTop: VS(20) },
});

export default Profile;
