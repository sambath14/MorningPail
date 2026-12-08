import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { DarkTheme, Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { MS, VS } from '../../Screens/Utils/Constants';

interface LoaderProps {
  message?: string;
  dark?: boolean;
}

const Loader: React.FC<LoaderProps> = ({ message = 'Loading...', dark = false }) => {
  const theme = dark ? DarkTheme : LightTheme;
  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ActivityIndicator size="large" color={theme.primary} />
      <Text style={[styles.text, { color: theme.onSurfaceVariant }]}>
        {message}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: MS(24),
  },
  text: {
    marginTop: VS(12),
    fontFamily: Fonts.medium,
    fontSize: MS(14),
  },
});

export default Loader;
