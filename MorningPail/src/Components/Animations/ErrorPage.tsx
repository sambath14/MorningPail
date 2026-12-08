import { StyleSheet, Text, View } from 'react-native';
import React from 'react';
import { HS, VS } from '../../Screens/Utils/Constants';
import CommonButton from '../CommonButton/CommonButton';
import LottieView from 'lottie-react-native';

const ErrorPage = ({ onRetry }: { onRetry: () => {} }) => {
  return (
    <View style={{ flex: 1 }}>
      <LottieView
        source={ require('./Cancel.json')}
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
      <CommonButton title="Retry" onPress={onRetry} />
    </View>
  );
};

export default ErrorPage;

const styles = StyleSheet.create({});
