import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';

export function ThemeToggle() {
  const { isDark, colors, toggleTheme } = useTheme();
  const rot = useSharedValue(isDark ? 180 : 0);

  useEffect(() => {
    rot.value = withSpring(isDark ? 180 : 0, { damping: 14, stiffness: 180 });
  }, [isDark, rot]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rot.value}deg` }],
  }));

  return (
    <Pressable
      onPress={toggleTheme}
      accessibilityLabel="Toggle dark mode"
      style={[
        styles.btn,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <Animated.View style={animStyle}>
        <Ionicons
          name={isDark ? 'moon' : 'sunny'}
          size={18}
          color={isDark ? '#FCD34D' : '#D97706'}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
