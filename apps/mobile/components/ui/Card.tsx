import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { Radius, Spacing } from '../../constants/Spacing';
import { Shadows } from '../../constants/Shadows';
import { useTheme } from '../../hooks/useTheme';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  accentLeft?: string;
  padded?: boolean;
}

export function Card({
  children,
  style,
  accentLeft,
  padded = true,
}: CardProps) {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          padding: padded ? Spacing.cardPad : 0,
        },
        accentLeft ? { borderLeftWidth: 3.5, borderLeftColor: accentLeft } : undefined,
        Shadows.card(isDark),
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
});
