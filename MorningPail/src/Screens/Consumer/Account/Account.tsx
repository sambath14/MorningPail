import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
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
import Icon from '../../../Components/Icon/Icon';
import { useDispatch, useSelector } from 'react-redux';
import Header from '../../../Components/Header/Header';
import ConfirmModal from '../../../Components/Modals/ConfirmModal';
import { logout } from '../../../Hooks/Redux/Auth';
import { AppDispatch, RootState } from '../../../Hooks/Redux/Store';
import { extractErrorMessage, get, post } from '../../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../../ApiClient/Constants';
import { Fonts, LightTheme } from '../../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../../Utils/Constants';
import { RootStackParamList } from '../../Utils/Types';

const Account: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const [logoutModal, setLogoutModal] = useState(false);
  const [bottleModal, setBottleModal] = useState(false);
  const [bottleCount, setBottleCount] = useState('1');
  const [bottleNotes, setBottleNotes] = useState('');
  const [bottleReturns, setBottleReturns] = useState<
    Array<{
      id: string;
      bottleCount: number;
      status: string;
      notes?: string | null;
      requestedAt?: string;
    }>
  >([]);
  const [pendingBottles, setPendingBottles] = useState<number>(0);
  const [submittingBottle, setSubmittingBottle] = useState(false);
  const [bottleError, setBottleError] = useState<string | null>(null);

  const loadBottleReturns = useCallback(async () => {
    try {
      const res = await get<
        | Array<{
            id: string;
            bottleCount: number;
            status: string;
            notes?: string | null;
            requestedAt?: string;
          }>
        | {
            bottleReturns?: Array<{
              id: string;
              bottleCount: number;
              status: string;
              notes?: string | null;
              requestedAt?: string;
            }>;
            data?: Array<{
              id: string;
              bottleCount: number;
              status: string;
              notes?: string | null;
              requestedAt?: string;
            }>;
          }
      >(ENDPOINTS.CUSTOMER_BOTTLE_RETURNS);
      const list = Array.isArray(res)
        ? res
        : (res?.bottleReturns ?? res?.data ?? []);
      const safeList = Array.isArray(list) ? list : [];
      setBottleReturns(safeList);
      const pending = safeList
        .filter((r) => r?.status === 'pending')
        .reduce((sum, r) => sum + (r?.bottleCount ?? 0), 0);
      setPendingBottles(pending);
    } catch {
      // keep existing state on background fetch failure
    }
  }, []);

  useEffect(() => {
    loadBottleReturns();
  }, [loadBottleReturns]);

  const handleReturnBottle = async () => {
    const trimmed = bottleCount.trim();
    const count = trimmed ? Number(trimmed) : NaN;
    if (!Number.isInteger(count) || count < 1) {
      const msg = 'Enter a valid bottle count (at least 1)';
      setBottleError(msg);
      Toast(msg);
      return;
    }
    setSubmittingBottle(true);
    setBottleError(null);
    try {
      const res = await post<
        | {
            id?: string;
            bottleCount?: number;
            status?: string;
            notes?: string | null;
            requestedAt?: string;
            bottleReturn?: {
              id: string;
              bottleCount: number;
              status: string;
              notes?: string | null;
              requestedAt?: string;
            };
            data?: {
              id: string;
              bottleCount: number;
              status: string;
              notes?: string | null;
              requestedAt?: string;
            };
          }
        | undefined
      >(ENDPOINTS.CUSTOMER_BOTTLE_RETURNS, {
        bottleCount: count,
        notes: bottleNotes.trim() || undefined,
      });
      const created = res?.bottleReturn ?? res?.data ?? res;
      if (created?.id) {
        setBottleReturns((prev) => [
          {
            id: created.id!,
            bottleCount: created.bottleCount ?? count,
            status: created.status ?? 'pending',
            notes: created.notes ?? (bottleNotes.trim() || null),
            requestedAt: created.requestedAt,
          },
          ...prev,
        ]);
      }
      setPendingBottles((prev) => prev + count);
      await loadBottleReturns();
      setBottleModal(false);
      setBottleCount('1');
      setBottleNotes('');
      Toast(`Bottle return request (${count}) submitted`);
    } catch (err) {
      const msg = extractErrorMessage(err);
      setBottleError(msg);
      Toast(msg);
    } finally {
      setSubmittingBottle(false);
    }
  };

  const handleLogout = () => {
    setLogoutModal(false);
    dispatch(logout());
    navigation.reset({ index: 0, routes: [{ name: 'RoleSelect' }] });
  };

  const menuItems = [
    {
      icon: 'person',
      label: 'Profile & Delivery Address',
      onPress: () => navigation.navigate('Profile'),
    },
    {
      icon: 'notifications',
      label: 'Notifications',
      onPress: () => navigation.navigate('Notifications'),
    },
    {
      icon: 'emoji_events',
      label: 'Rewards & Milestones',
      onPress: () => navigation.navigate('Rewards'),
    },
    {
      icon: 'recycling',
      label:
        pendingBottles > 0
          ? `Return Empty Bottles (${pendingBottles} pending)`
          : 'Return Empty Bottles',
      onPress: () => setBottleModal(true),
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
                name="chevron_right"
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

      <Modal visible={bottleModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Return Empty Bottles</Text>
            <Text style={styles.modalLabel}>Number of Bottles</Text>
            <TextInput
              value={bottleCount}
              onChangeText={setBottleCount}
              keyboardType="number-pad"
              style={styles.modalInput}
              placeholder="e.g. 2"
            />
            <Text style={styles.modalLabel}>Note (optional)</Text>
            <TextInput
              value={bottleNotes}
              onChangeText={setBottleNotes}
              style={styles.modalInput}
              placeholder="Left at gate"
            />
            {bottleError ? (
              <Text style={styles.modalErrorText}>{bottleError}</Text>
            ) : null}
            {bottleReturns.length > 0 ? (
              <View style={styles.historyBox}>
                <Text style={styles.modalLabel}>Recent Requests</Text>
                {bottleReturns.slice(0, 3).map((item) => (
                  <View key={item.id} style={styles.historyRow}>
                    <Text style={styles.historyText}>
                      {item.bottleCount} bottle{item.bottleCount === 1 ? '' : 's'}
                    </Text>
                    <Text style={styles.historyStatus}>
                      {(item.status ?? 'pending').toUpperCase()}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => {
                  setBottleError(null);
                  setBottleModal(false);
                }}
                style={styles.modalCancel}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleReturnBottle}
                disabled={submittingBottle || !bottleCount.trim()}
                style={[
                  styles.modalConfirm,
                  (submittingBottle || !bottleCount.trim()) && { opacity: 0.5 },
                ]}
              >
                <Text style={styles.modalConfirmText}>
                  {submittingBottle ? 'Submitting...' : 'Submit'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: HS(20),
  },
  modalCard: {
    backgroundColor: LightTheme.surface,
    borderRadius: MS(14),
    padding: HS(18),
  },
  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: MS(16),
    color: LightTheme.onSurface,
    marginBottom: VS(12),
  },
  modalLabel: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.outline,
    marginBottom: VS(4),
  },
  modalInput: {
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
    borderRadius: MS(8),
    paddingHorizontal: HS(12),
    paddingVertical: VS(8),
    marginBottom: VS(12),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: LightTheme.onSurface,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: HS(10),
  },
  modalCancel: { paddingHorizontal: HS(14), paddingVertical: VS(8) },
  modalCancelText: { fontFamily: Fonts.medium, fontSize: MS(14), color: LightTheme.outline },
  modalConfirm: {
    backgroundColor: LightTheme.primary,
    paddingHorizontal: HS(16),
    paddingVertical: VS(8),
    borderRadius: MS(8),
  },
  modalConfirmText: { fontFamily: Fonts.semiBold, fontSize: MS(14), color: LightTheme.onPrimary },
  modalErrorText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.error,
    marginBottom: VS(10),
  },
  historyBox: {
    backgroundColor: LightTheme.surfaceVariant,
    borderRadius: MS(8),
    padding: HS(10),
    marginBottom: VS(12),
    gap: VS(4),
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyText: {
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onSurface,
  },
  historyStatus: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(11),
    color: LightTheme.primary,
  },
});

export default Account;
