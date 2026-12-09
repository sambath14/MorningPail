import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { get } from '../../ApiClient/ApiClient';
import { ServerTimeResponse } from '../../ApiClient/ApiTypes';
import { ENDPOINTS } from '../../ApiClient/Constants';
import { Storage } from '../../Hooks/Storage';
import { Fonts, LightTheme } from '../Utils/ColorFonts';
import { MS, VS } from '../Utils/Constants';
import { RootStackParamList } from '../Utils/Types';

const SplashScreen: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const timeRes = await get<ServerTimeResponse>(ENDPOINTS.TIME);
        if (timeRes?.serverTime) {
          Storage.setServerTimeOffset(
            new Date(timeRes.serverTime).getTime() - Date.now(),
          );
        }
      } catch {
        // Offline bootstrap continues with cached offsetMs
      }

      if (!active) {
        return;
      }

      const token = Storage.getToken();
      const user = Storage.getUser();
      const role = Storage.getRole();

      if (token && user && role === 'customer') {
        navigation.reset({ index: 0, routes: [{ name: 'ConsumerTabs' }] });
      } else if (token && user && role === 'rider') {
        navigation.reset({ index: 0, routes: [{ name: 'RiderRoute' }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'RoleSelect' }] });
      }
    };

    const timer = setTimeout(bootstrap, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.logoWrap}>
        <Icon name="pail-outline" size={MS(52)} color={LightTheme.onPrimary} />
      </View>
      <Text style={styles.title}>MorningPail</Text>
      <Text style={styles.subtitle}>Fresh dairy before 7:00 AM</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LightTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    width: MS(92),
    height: MS(92),
    borderRadius: MS(24),
    backgroundColor: LightTheme.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: VS(18),
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: MS(30),
    fontWeight: '700',
    color: LightTheme.onPrimary,
  },
  subtitle: {
    marginTop: VS(6),
    fontFamily: Fonts.medium,
    fontSize: MS(14),
    color: '#DBEAFE',
  },
});

export default SplashScreen;
