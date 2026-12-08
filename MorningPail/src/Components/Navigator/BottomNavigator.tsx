import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import React, { useState } from 'react';
import { C } from '../../Screens/Utils/ColorFonts';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProps } from './StackNavigator';
import { Home_icon, white_heart } from '../../assets/Images/ImgIndex';
import { HS, MS, VS } from '../../Screens/Utils/Constants';

type Option = 'home' | 'favorites';

const BottomNavigator = () => {
  const route = useRoute();
  const { navigate } = useNavigation<StackNavigationProps>();

  const navigateTo = (to: Option): void => {
    navigate(to);
  };

  return (
    <View
      style={{
        backgroundColor: C.WHITE,
        flexDirection: 'row',
        justifyContent: 'space-evenly',
        alignItems: 'center',
      }}
    >
      <TouchableOpacity
        activeOpacity={0.6}
        style={{
          padding: MS(15),
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onPress={() => {
          navigateTo('home');
        }}
      >
        <Image
          source={Home_icon}
          style={{
            height: VS(25),
            width: HS(25),
            tintColor: route.name === 'home' ? C.PRIMARY : C.BLACK,
          }}
          resizeMode="contain"
        />
        <Text
          style={{
            fontSize: MS(16),
            color: route.name === 'home' ? C.PRIMARY : C.BLACK,
          }}
        >
          Home
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        activeOpacity={0.6}
        style={{
          padding: MS(15),
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onPress={() => {
          navigateTo('favorites');
        }}
      >
        <Image
          source={white_heart}
          style={{
            height: VS(25),
            width: HS(25),
            tintColor: route.name === 'favorites' ? C.PRIMARY : C.BLACK,
          }}
          resizeMode="contain"
        />
        <Text
          style={{
            fontSize: MS(16),
            color: route.name === 'favorites' ? C.PRIMARY : C.BLACK,
          }}
        >
          Favoutire
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default BottomNavigator;

const styles = StyleSheet.create({});
