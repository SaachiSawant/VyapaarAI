import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { FontFamily } from '../constants/Typography';
import { useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';

export function SplashOverlay({ onFinish }: { onFinish: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  const scale = useSharedValue(0.5);
  const progress = useSharedValue(0.08);

  useEffect(() => {
    scale.value = withSpring(1, { damping: 12, stiffness: 160 });
    progress.value = withTiming(1, { duration: 1100 });
    const timer = setTimeout(onFinish, 1300);
    return () => clearTimeout(timer);
  }, [onFinish, progress, scale]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  return (
    <Animated.View
      exiting={FadeOut.duration(360)}
      style={[styles.root, { backgroundColor: colors.bg }]}
    >
      <Animated.View
        style={[
          styles.logo,
          { backgroundColor: colors.navy },
          logoStyle,
        ]}
      >
        <Text style={styles.logoLetter}>V</Text>
      </Animated.View>

      <Text style={[styles.word, { color: colors.text }]}>
        Vyapaar <Text style={{ color: colors.accent }}>AI</Text>
      </Text>
      <Text style={[styles.tag, { color: colors.sub }]}>{t('splash.tag')}</Text>

      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: colors.accent },
            barStyle,
          ]}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  logo: {
    width: 82,
    height: 82,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 38,
    color: '#FFFFFF',
  },
  word: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 30,
  },
  tag: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  track: {
    width: 150,
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
    marginTop: 8,
  },
  fill: {
    height: '100%',
    borderRadius: 99,
  },
});
