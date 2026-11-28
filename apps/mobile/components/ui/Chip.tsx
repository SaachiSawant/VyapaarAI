import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { FontFamily } from '../../constants/Typography';
import { Radius } from '../../constants/Spacing';
import { useTheme } from '../../hooks/useTheme';

type ChipVariant = 'up' | 'warn' | 'cyan' | 'dim' | 'error';

interface ChipProps {
  label: string;
  variant?: ChipVariant;
  icon?: React.ReactNode;
  style?: ViewStyle;
  onDarkHero?: boolean;
}

export function Chip({
  label,
  variant = 'dim',
  icon,
  style,
  onDarkHero = false,
}: ChipProps) {
  const { colors } = useTheme();

  const palette = (() => {
    if (onDarkHero) {
      if (variant === 'up') {
        return { bg: 'rgba(110, 231, 183, 0.18)', fg: colors.successLift };
      }
      if (variant === 'warn') {
        return { bg: 'rgba(252, 211, 77, 0.16)', fg: colors.warningLift };
      }
      return { bg: 'rgba(127, 197, 221, 0.16)', fg: colors.accentLift };
    }
    switch (variant) {
      case 'up':
        return { bg: colors.successBg, fg: colors.success };
      case 'warn':
        return { bg: colors.warningBg, fg: colors.warning };
      case 'cyan':
        return { bg: colors.accentSoft, fg: colors.accent };
      case 'error':
        return { bg: colors.errorBg, fg: colors.error };
      default:
        return { bg: colors.bgSecondary, fg: colors.sub };
    }
  })();

  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }, style]}>
      {icon}
      <Text style={[styles.text, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  text: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
});
