import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';

interface InputComponentProps extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: ViewStyle;
  dark?: boolean;
}

const InputComponent: React.FC<InputComponentProps> = ({
  label,
  error,
  containerStyle,
  dark = false,
  style,
  ...rest
}) => {
  const borderColor = error
    ? LightTheme.error
    : dark
      ? '#334155'
      : LightTheme.outlineVariant;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <Text
          style={[
            styles.label,
            { color: dark ? '#CBD5E1' : LightTheme.onSurfaceVariant },
          ]}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={dark ? '#64748B' : LightTheme.outline}
        style={[
          styles.input,
          {
            backgroundColor: dark ? '#1E293B' : LightTheme.surface,
            color: dark ? '#F8FAFC' : LightTheme.onSurface,
            borderColor,
          },
          style,
        ]}
        {...rest}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: VS(12),
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: MS(13),
    fontWeight: '500',
    marginBottom: VS(6),
  },
  input: {
    height: VS(48),
    borderWidth: 1,
    borderRadius: MS(12),
    paddingHorizontal: HS(14),
    fontFamily: Fonts.regular,
    fontSize: MS(15),
  },
  error: {
    marginTop: VS(4),
    fontSize: MS(12),
    color: LightTheme.error,
  },
});

export default InputComponent;
