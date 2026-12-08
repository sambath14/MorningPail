import { Image, StyleSheet, Text, View } from 'react-native';
import React, { useEffect } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HS, MMKVStorage, VS } from '../Utils/Constants';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProps } from '../../Components/Navigator/StackNavigator';
import { Logo } from '../../assets/Images/ImgIndex';

const SplashScreen = () => {
  const { navigate } = useNavigation<StackNavigationProps>();
  useEffect(() => {
    navigateTo();
  }, []);

  const navigateTo = (): void => {
    const isLoggedIn: boolean | undefined = MMKVStorage.getBoolean('isLogged');
    navigate(isLoggedIn ? 'home' : 'login');
  };

  return (
    <SafeAreaView style={{flex:1,alignItems:'center',justifyContent:'center'}}>
      <Image source={Logo} style={{height:VS(300),width:HS(300)}} resizeMode='contain'/>
    </SafeAreaView>
  );
};

export default SplashScreen;

const styles = StyleSheet.create({});
