import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { DarkTheme, Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { MS, VS } from '../../Screens/Utils/Constants';
import CommonButton from '../CommonButton/CommonButton';

interface EmptyStateProps {
  icon?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  dark?: boolean;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'package-variant',
  title,
  subtitle,
  actionLabel,
  onAction,
  dark = false,
}) => {
  const theme = dark ? DarkTheme : LightTheme;
  return (
    <View style={styles.container}>
      <Icon name={icon} size={MS(48)} color={theme.outline} />
      <Text style={[styles.title, { color: theme.onSurface }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
          {subtitle}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <CommonButton
          title={actionLabel}
          onPress={onAction}
          style={styles.button}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: VS(40),
    paddingHorizontal: MS(24),
  },
  title: {
    marginTop: VS(12),
    fontFamily: Fonts.semiBold,
    fontSize: MS(16),
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: VS(6),
    fontFamily: Fonts.regular,
    fontSize: MS(13),
    textAlign: 'center',
  },
  button: {
    marginTop: VS(16),
    minWidth: MS(150),
  },
});

export default EmptyState;
