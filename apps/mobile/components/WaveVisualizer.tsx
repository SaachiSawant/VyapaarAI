import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface WaveBarProps {
  index: number;
  playing: boolean;
}

function WaveBar({ index, playing }: WaveBarProps) {
  const basePct = 18 + Math.abs(Math.sin(index * 1.3)) * 30;
  const peakPct = 46 + Math.abs(Math.sin(index * 2.1)) * 50;
  const heightPct = useSharedValue(basePct);

  useEffect(() => {
    if (playing) {
      heightPct.value = withDelay(
        (index % 8) * 65,
        withRepeat(
          withSequence(
            withTiming(peakPct, { duration: 420, easing: Easing.inOut(Easing.ease) }),
            withTiming(basePct, { duration: 420, easing: Easing.inOut(Easing.ease) })
          ),
          -1,
          true
        )
      );
    } else {
      heightPct.value = withTiming(basePct, { duration: 240 });
    }
  }, [basePct, heightPct, index, peakPct, playing]);

  const animStyle = useAnimatedStyle(() => ({
    height: `${heightPct.value}%`,
    backgroundColor: playing ? '#7FC5DD' : 'rgba(159, 197, 222, 0.38)',
  }));

  return <Animated.View style={[styles.bar, animStyle]} />;
}

export function WaveVisualizer({ playing }: { playing: boolean }) {
  return (
    <View style={styles.wrap}>
      {Array.from({ length: 24 }).map((_, i) => (
        <WaveBar key={i} index={i} playing={playing} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  bar: {
    flex: 1,
    minWidth: 2,
    maxWidth: 6,
    borderRadius: 99,
  },
});
