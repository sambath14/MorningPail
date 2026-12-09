import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { extractErrorMessage, post } from '../../ApiClient/ApiClient';
import { ENDPOINTS } from '../../ApiClient/Constants';
import CommonButton from '../../Components/CommonButton/CommonButton';
import InputComponent from '../../Components/InputComponents/InputComponent';
import { setCredentials } from '../../Hooks/Redux/Auth';
import { Fonts, LightTheme } from '../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../Utils/Constants';
import { RootStackParamList, User } from '../Utils/Types';

const Login: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Login'>>();
  const dispatch = useDispatch();
  const role = route.params?.role ?? 'consumer';

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSendOtp = async () => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setErrorMsg('Please enter a valid 10-digit phone number');
      Toast('Please enter a valid 10-digit phone number');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      await post(ENDPOINTS.AUTH_LOGIN, { phone: cleaned, role });
      setOtpSent(true);
      Toast('OTP sent (use 123456 for mock)');
    } catch (err) {
      const hasResponse = Boolean((err as { response?: unknown })?.response);
      if (hasResponse) {
        const msg = extractErrorMessage(err);
        setErrorMsg(msg);
        Toast(msg);
      } else {
        // Fallback for offline/dev mock when server is not running
        setOtpSent(true);
        Toast('Mock OTP ready: 123456');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleaned = phone.replace(/\D/g, '');
    if (otp.trim().length < 4) {
      setErrorMsg('Enter the 6-digit OTP');
      Toast('Enter the 6-digit OTP');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await post<{ token?: string; user?: User }>(
        ENDPOINTS.AUTH_VERIFY_OTP,
        { phone: cleaned, otp: otp.trim(), role },
      );
      if (!res?.token || !res?.user) {
        throw new Error('Invalid server response');
      }
      dispatch(setCredentials({ token: res.token, user: res.user, role }));
      navigation.reset({
        index: 0,
        routes: [{ name: role === 'rider' ? 'RiderRoute' : 'ConsumerTabs' }],
      });
    } catch (err) {
      const hasResponse = Boolean((err as { response?: unknown })?.response);
      if (hasResponse) {
        const msg = extractErrorMessage(err);
        setErrorMsg(msg);
        Toast(msg);
      } else if (otp.trim() === '123456') {
        const mockUser: User = {
          id: `${role}_${cleaned}`,
          name: role === 'rider' ? 'Ramesh Kumar' : 'Ananya Sharma',
          phone: cleaned,
          role,
          address: 'Flat 402, Greenview Apartments, Indiranagar',
          landmark: 'Near Metro Pillar 64',
          locationConfirmed: true,
          deliveryInstructions: 'Leave in insulated bag outside door',
          streakDays: 12,
          walletBalance: 420,
        };
        dispatch(
          setCredentials({
            token: `mock_token_${role}_${Date.now()}`,
            user: mockUser,
            role,
          }),
        );
        navigation.reset({
          index: 0,
          routes: [{ name: role === 'rider' ? 'RiderRoute' : 'ConsumerTabs' }],
        });
      } else {
        const msg = 'Invalid OTP. Use 123456 for mock login.';
        setErrorMsg(msg);
        Toast(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.inner}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Change role</Text>
        </TouchableOpacity>

        <Text style={styles.roleTag}>
          {role === 'rider' ? 'Rider Sign In' : 'Customer Sign In'}
        </Text>
        <Text style={styles.title}>Welcome to MorningPail</Text>
        <Text style={styles.subtitle}>
          Enter your mobile number to receive a one-time verification code.
        </Text>

        <View style={styles.form}>
          <InputComponent
            label="Mobile Number"
            placeholder="9876543210"
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={setPhone}
          />

          {otpSent ? (
            <InputComponent
              label="OTP (Mock: 123456)"
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              value={otp}
              onChangeText={setOtp}
            />
          ) : null}

          {errorMsg ? (
            <Text style={styles.errorText}>{errorMsg}</Text>
          ) : null}
          <CommonButton
            title={otpSent ? 'Verify & Continue' : 'Send OTP'}
            onPress={otpSent ? handleVerifyOtp : handleSendOtp}
            loading={loading}
            style={styles.submitBtn}
          />
          {loading ? (
            <Text style={styles.wakingText}>
              Server is waking up, please wait
            </Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LightTheme.background,
  },
  inner: {
    flex: 1,
    paddingHorizontal: HS(20),
    paddingTop: VS(20),
  },
  backBtn: {
    marginBottom: VS(20),
  },
  backText: {
    fontFamily: Fonts.medium,
    fontSize: MS(14),
    color: LightTheme.primary,
  },
  roleTag: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(13),
    fontWeight: '600',
    color: LightTheme.primaryContainer,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: VS(6),
    fontFamily: Fonts.bold,
    fontSize: MS(26),
    fontWeight: '700',
    color: LightTheme.onBackground,
  },
  subtitle: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(14),
    color: LightTheme.onSurfaceVariant,
    marginBottom: VS(24),
  },
  form: {
    backgroundColor: LightTheme.surface,
    padding: MS(18),
    borderRadius: MS(16),
    borderWidth: 1,
    borderColor: LightTheme.outlineVariant,
  },
  submitBtn: {
    marginTop: VS(8),
  },
  wakingText: {
    marginTop: VS(10),
    textAlign: 'center',
    fontFamily: Fonts.medium,
    fontSize: MS(12),
    color: LightTheme.onSurfaceVariant,
  },
  errorText: {
    marginBottom: VS(8),
    fontFamily: Fonts.medium,
    fontSize: MS(13),
    color: LightTheme.error,
  },
});

export default Login;
