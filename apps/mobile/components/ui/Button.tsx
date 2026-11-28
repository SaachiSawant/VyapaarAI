import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { useTheme } from '../../hooks/useTheme';

type Variant = 'primary' | 'ghost' | 'mint' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  compact?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  style,
  compact = false,
}: ButtonProps) {
  const { colors, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bgColor = (() => {
    if (variant === 'primary') return colors.primary;
    if (variant === 'mint') return isDark ? '#16A34A' : colors.success;
    if (variant === 'danger') return colors.error;
    return colors.card;
  })();

  const textColor =
    variant === 'ghost' ? colors.text : colors.primaryText;

  const borderStyle =
    variant === 'ghost'
      ? { borderWidth: 1, borderColor: colors.borderStrong }
      : {};

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled || loading}
      onPressIn={() => {
        scale.value = withSpring(0.96, { damping: 16, stiffness: 320 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 14, stiffness: 280 });
      }}
      style={[
        styles.base,
        compact && styles.compact,
        { backgroundColor: bgColor, opacity: disabled ? 0.55 : 1 },
        borderStyle,
        animStyle,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, compact && styles.compactLabel, { color: textColor }]}>
            {label}
          </Text>
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: Radius.md + 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  compact: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  label: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
    letterSpacing: 0.15,
  },
  compactLabel: {
    fontSize: 13,
  },
});
