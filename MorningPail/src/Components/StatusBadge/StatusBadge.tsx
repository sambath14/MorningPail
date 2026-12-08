import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Fonts, LightTheme } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';

export type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  variant = 'neutral',
}) => {
  const palette = {
    success: {
      bg: LightTheme.successContainer,
      text: LightTheme.onSuccessContainer,
    },
    warning: {
      bg: LightTheme.warningContainer,
      text: LightTheme.onWarningContainer,
    },
    error: {
      bg: LightTheme.errorContainer,
      text: LightTheme.onErrorContainer,
    },
    info: {
      bg: LightTheme.primarySoft,
      text: LightTheme.primary,
    },
    neutral: {
      bg: LightTheme.surfaceVariant,
      text: LightTheme.onSurfaceVariant,
    },
  }[variant];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: HS(10),
    paddingVertical: VS(4),
    borderRadius: MS(999),
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: Fonts.semiBold,
    fontSize: MS(11),
    fontWeight: '600',
  },
});

export default StatusBadge;
