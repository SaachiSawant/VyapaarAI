import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../constants/Typography';
import { Shadows } from '../../constants/Shadows';
import { useAppStore } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';

export function ToastOverlay() {
  const toasts = useAppStore((s) => s.toasts);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  if (toasts.length === 0) return null;

  return (
    <View style={[styles.container, { top: insets.top + 10 }]} pointerEvents="none">
      {toasts.map((t) => {
        const iconName =
          t.type === 'ok'
            ? 'checkmark-circle'
            : t.type === 'warn'
            ? 'alert-circle'
            : 'close-circle';
        const iconColor =
          t.type === 'ok'
            ? colors.success
            : t.type === 'warn'
            ? colors.warning
            : colors.error;

        return (
          <Animated.View
            key={t.id}
            entering={FadeInUp.springify().damping(16).stiffness(240)}
            exiting={FadeOutUp.duration(220)}
            style={[
              styles.toast,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderStrong,
              },
              Shadows.card(isDark),
            ]}
          >
            <Ionicons name={iconName} size={18} color={iconColor} />
            <Text style={[styles.text, { color: colors.text }]} numberOfLines={2}>
              {t.message}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
    alignItems: 'center',
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 15,
    borderWidth: 1,
    maxWidth: '94%',
  },
  text: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13,
    flexShrink: 1,
  },
});
