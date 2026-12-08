import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { DarkTheme, Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { MS, VS } from '../../Screens/Utils/Constants';
import CommonButton from '../CommonButton/CommonButton';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
  dark?: boolean;
}

const ErrorState: React.FC<ErrorStateProps> = ({
  message = 'Something went wrong. Please try again.',
  onRetry,
  dark = false,
}) => {
  const theme = dark ? DarkTheme : LightTheme;
  return (
    <View style={styles.container}>
      <Icon name="alert-circle-outline" size={MS(44)} color={theme.error} />
      <Text style={[styles.message, { color: theme.onSurface }]}>{message}</Text>
      {onRetry ? (
        <CommonButton title="Retry" onPress={onRetry} style={styles.button} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: VS(36),
    paddingHorizontal: MS(24),
  },
  message: {
    marginTop: VS(10),
    fontFamily: Fonts.medium,
    fontSize: MS(14),
    textAlign: 'center',
  },
  button: {
    marginTop: VS(14),
    minWidth: MS(130),
  },
});

export default ErrorState;
