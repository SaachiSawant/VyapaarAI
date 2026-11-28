import React, { useEffect, useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useAppStore } from '../../hooks/useAppStore';

const { height: SCREEN_H } = Dimensions.get('window');
const CONFETTI_COLORS = ['#3898B8', '#15803D', '#132B4C', '#D97706', '#6EE7B7'];

interface PieceProps {
  index: number;
}

function ConfettiPiece({ index }: PieceProps) {
  const translateY = useSharedValue(-20);
  const translateX = useSharedValue(0);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);

  const leftPct = 15 + ((index * 37) % 70);
  const dx = ((index % 7) - 3) * 32;
  const delay = (index % 6) * 55;
  const size = 7 + (index % 4);

  useEffect(() => {
    translateY.value = withDelay(delay, withTiming(SCREEN_H * 0.72, { duration: 1450 }));
    translateX.value = withDelay(delay, withTiming(dx, { duration: 1450 }));
    rotate.value = withDelay(delay, withTiming(540, { duration: 1450 }));
    opacity.value = withDelay(delay + 850, withTiming(0, { duration: 600 }));
  }, [delay, dx, opacity, rotate, translateX, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
      { rotate: `${rotate.value}deg` },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: `${leftPct}%`,
          width: size,
          height: size,
          backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        },
        animStyle,
      ]}
    />
  );
}

export function ConfettiBurst() {
  const trigger = useAppStore((s) => s.confettiTrigger);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (trigger > 0) {
      setBurstKey(trigger);
      const t = setTimeout(() => setBurstKey(0), 1900);
      return () => clearTimeout(t);
    }
  }, [trigger]);

  if (!burstKey) return null;

  return (
    <View style={styles.layer} pointerEvents="none">
      {Array.from({ length: 24 }).map((_, i) => (
        <ConfettiPiece key={`${burstKey}-${i}`} index={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 990,
    overflow: 'hidden',
  },
  piece: {
    position: 'absolute',
    top: 90,
    borderRadius: 2,
  },
});
