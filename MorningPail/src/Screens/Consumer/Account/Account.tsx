import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useDispatch, useSelector } from 'react-redux';
import Header from '../../../Components/Header/Header';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import { logout } from '../../../Hooks/Redux/Auth';
import { RootState } from '../../../Hooks/Redux/Store';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const Account: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const [logoutModal, setLogoutModal] = useState(false);

  const handleLogout = () => {
    setLogoutModal(false);
    dispatch(logout());
    navigation.reset({ index: 0, routes: [{ name: 'RoleSelect' }] });
  };

  const menuItems = [
    {
      icon: 'account-edit-outline',
      label: 'Profile & Delivery Address',
      onPress: () => navigation.navigate('Profile'),
    },
    {
      icon: 'bell-outline',
      label: 'Notifications',
      onPress: () => navigation.navigate('Notifications'),
    },
    {
      icon: 'trophy-outline',
      label: 'Rewards & Milestones',
      onPress: () => navigation.navigate('Rewards'),
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Header title="Account" showConsumerActions />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.name ?? 'A').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.name ?? 'Customer'}</Text>
            <Text style={styles.phone}>+91 {user?.phone ?? '9876543210'}</Text>
          </View>
        </View>

        <View style={styles.menuCard}>
          {menuItems.map((item, idx) => (
            <TouchableOpacity
              key={item.label}
              style={[
                styles.menuRow,
                idx < menuItems.length - 1 && styles.menuBorder,
              ]}
              onPress={item.onPress}
            >
              <View style={styles.menuLeft}>
                <Icon name={item.icon} size={MS(22)} color={LightTheme.primary} />
                <Text style={styles.menuLabel}>{item.label}</Text>
              </View>
              <Icon
                name="chevron-right"
                size={MS(22)}
                color={LightTheme.outline}
              />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => setLogoutModal(true)}
        >
          <Icon name="logout" size={MS(20)} color={LightTheme.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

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
  safe: { flex: 1, backgroundColor: LightTheme.background },
  content: { padding: HS(16), paddingBottom: VS(32) },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: MS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(16),
  },
  avatar: {
    width: MS(52),
    height: MS(52),
    borderRadius: MS(26),
    backgroundColor: LightTheme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: HS(14),
  },
  avatarText: {
    fontFamily: Fonts.bold,
    fontSize: MS(20),
    fontWeight: '700',
    color: LightTheme.primary,
  },
  profileInfo: { flex: 1 },
  name: {
    fontFamily: Fonts.bold,
    fontSize: MS(17),
    fontWeight: '700',
    color: LightTheme.onSurface,
  },
  phone: {
    marginTop: VS(3),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    color: LightTheme.onSurfaceVariant,
  },
  menuCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    marginBottom: VS(20),
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: MS(16),
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: LightTheme.outlineVariant,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HS(12),
  },
  menuLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: HS(8),
    backgroundColor: LightTheme.errorContainer,
    paddingVertical: VS(14),
    borderRadius: MS(12),
  },
  logoutText: {
    fontFamily: Fonts.bold,
    fontSize: MS(15),
    fontWeight: '700',
    color: LightTheme.error,
  },
});

export default Account;
