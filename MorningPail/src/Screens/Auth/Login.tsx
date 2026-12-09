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
import { LoginRequest, LoginResponse } from '../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../ApiClient/Constants';
import CommonButton from '../../Components/CommonButton/CommonButton';
import InputComponent from '../../Components/InputComponents/InputComponent';
import { setCredentials } from '../../Hooks/Redux/Auth';
import { getDeviceFcmToken } from '../../Services/NotificationService';
import { Fonts, LightTheme } from '../Utils/ColorFonts';
import { HS, MS, Toast, VS } from '../Utils/Constants';
import { RootStackParamList } from '../Utils/Types';

const Login: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Login'>>();
  const dispatch = useDispatch();
  const role = route.params?.role ?? 'customer';

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setErrorMsg('Please enter a valid 10-digit phone number');
      return;
    }
    if (otp.trim().length < 4) {
      setErrorMsg('Enter the 6-digit OTP');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      const payload: LoginRequest = {
        phone: cleaned,
        otp: otp.trim(),
        role,
      };
      if (role === 'customer') {
        try {
          const fcmToken = await getDeviceFcmToken();
          if (fcmToken) {
            payload.fcmToken = fcmToken;
          }
        } catch (error) {
          console.warn('Unable to retrieve an FCM token before customer login.', error);
        }
      }
      const res = await post<LoginResponse>(ENDPOINTS.AUTH_LOGIN, payload);
      if (!res?.token || !res?.user) {
        throw new Error('Invalid login response');
      }
      dispatch(setCredentials({ token: res.token, user: res.user, role }));
      navigation.reset({
        index: 0,
        routes: [{ name: role === 'rider' ? 'RiderRoute' : 'ConsumerTabs' }],
      });
    } catch (err) {
      const msg = extractErrorMessage(err);
      setErrorMsg(msg);
      Toast(msg);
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
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <Text style={styles.backText}>← Change role</Text>
        </TouchableOpacity>

        <Text style={styles.roleTag}>
          {role === 'rider' ? 'Rider Sign In' : 'Customer Sign In'}
        </Text>
        <Text style={styles.title}>Welcome to MorningPail</Text>
        <Text style={styles.subtitle}>
          Enter your mobile number and OTP to continue.
        </Text>

        <View style={styles.form}>
          <InputComponent
            label="Mobile Number"
            placeholder="9999000011"
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={setPhone}
          />

          <InputComponent
            label="OTP"
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <CommonButton
            title="Sign In"
            onPress={handleLogin}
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
