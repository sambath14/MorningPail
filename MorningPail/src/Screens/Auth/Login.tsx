import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo } from '../../assets/Images/ImgIndex';
import { HS, MMKVStorage, Toast, VS } from '../Utils/Constants';
import InputComponent from '../../Components/InputComponents/InputComponent';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProps } from '../../Components/Navigator/StackNavigator';
import CommonButton from '../../Components/CommonButton/CommonButton';

type loginData = {
  email: string;
  password: string;
};

const Login = () => {
  const { navigate } = useNavigation<StackNavigationProps>();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const [data, setData] = useState<loginData>({
    email: '',
    password: '',
  });

  const [error, setError] = useState<boolean>(false);

  const onChange = (key: string, val: string): void => {
    setData(prev => ({
      ...prev,
      [key]: val,
    }));
  };

  const onSubmit = (): void => {

    if (
      !data.email ||
      !data.password ||
      data.password.length < 6 ||
      !emailRegex.test(data.email)
    ) {
      setError(true);
      return;
    }

    if (data.email !== 'test@gmail.com' || data.password !== '123456') {
      Toast('Please Enter Valid Crendentials');
      return;
    }

    setError(false);
    MMKVStorage.set('isLogged', true);
    navigate('home');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Image
            source={Logo}
            style={{ height: VS(200), width: HS(200) }}
            resizeMode="contain"
          />

          <View style={{ width: '90%', alignSelf: 'center' }}>
            <InputComponent
              onChangeText={val => onChange('email', val)}
              value={data.email}
              PlaceHolder='Email'
              errorText={
                error &&
                (!data.email || !emailRegex.test(data.email)) &&
                'Enter Valid Email'
              }
            />

            <InputComponent
              onChangeText={val => onChange('password', val)}
              value={data.password}
              PlaceHolder='Password'
              type='password'
              errorText={
                error &&
                (!data.password || data.password.length < 6) &&
                'Enter Valid Password'
              }
            />

            <CommonButton onPress={onSubmit} title="Submit" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default Login;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
