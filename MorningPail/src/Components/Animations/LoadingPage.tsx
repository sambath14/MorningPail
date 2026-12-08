import { StyleSheet, Text, View } from 'react-native';
import React from 'react';
import { HS, MS, VS } from '../../Screens/Utils/Constants';
import { C } from '../../Screens/Utils/ColorFonts';
import LottieView from 'lottie-react-native';

const LoadingPage = () => {
  return (
    <View style={{ flex: 1 }}>
      <LottieView
        source={require('./paper_plane.json')}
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
    </View>
  );
};

export default LoadingPage;

const styles = StyleSheet.create({});
