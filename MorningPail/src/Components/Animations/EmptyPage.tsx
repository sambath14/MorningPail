import { StyleSheet, Text, View } from 'react-native';
import React from 'react';
import { HS, MS, VS } from '../../Screens/Utils/Constants';
import { C } from '../../Screens/Utils/ColorFonts';
import LottieView from 'lottie-react-native';

const EmptyPage = ({ message }: { message: string }) => {
  return (
    <View style={{ flex: 1 }}>
      <LottieView
        source={require('./Cancel.json')}
        autoPlay
        loop={true}
        cacheComposition
        style={{
          height: VS(300),
          width: HS(300),
          alignSelf: 'center',
        }}
        resizeMode="contain"
      />
      <Text style={{ fontSize: 22, color: C.BLACK ,textAlign:'center'}}>{message}</Text>
    </View>
  );
};

export default EmptyPage;

const styles = StyleSheet.create({});
