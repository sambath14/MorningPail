import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';

interface CommonButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const CommonButton: React.FC<CommonButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
  textStyle,
}) => {
  const isDisabled = disabled || loading;

  const getContainerStyle = (): ViewStyle => {
    switch (variant) {
      case 'secondary':
        return { backgroundColor: LightTheme.secondaryContainer };
      case 'outline':
        return {
          backgroundColor: 'transparent',
          borderWidth: 1,
          borderColor: LightTheme.primary,
        };
      case 'danger':
        return { backgroundColor: LightTheme.error };
      default:
        return { backgroundColor: LightTheme.primary };
    }
  };

  const getTextColor = (): string => {
    switch (variant) {
      case 'secondary':
        return LightTheme.onSecondaryContainer;
      case 'outline':
        return LightTheme.primary;
      default:
        return LightTheme.onPrimary;
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.button,
        getContainerStyle(),
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={getTextColor()} size="small" />
      ) : (
        <Text style={[styles.text, { color: getTextColor() }, textStyle]}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: VS(48),
    borderRadius: MS(12),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HS(16),
  },
  disabled: {
    opacity: 0.55,
  },
  text: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(15),
    fontWeight: '600',
  },
});

export default CommonButton;
