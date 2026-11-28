import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { FontFamily } from '../constants/Typography';
import { useTheme } from '../hooks/useTheme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface GaugeArcProps {
  score: number;
  grade?: string;
}

export function GaugeArc({ score, grade = 'B' }: GaugeArcProps) {
  const { colors } = useTheme();
  const [displayScore, setDisplayScore] = useState(0);

  const r = 76;
  const cx = 95;
  const cy = 94;
  const arcLen = Math.PI * r; // ~238.7
  const pct = Math.max(0, Math.min(1, score / 100));

  const dashOffset = useSharedValue(arcLen);

  useEffect(() => {
    dashOffset.value = withTiming(arcLen * (1 - pct), {
      duration: 1100,
      easing: Easing.out(Easing.cubic),
    });

    const start = displayScore;
    const end = score;
    const t0 = Date.now();
    const dur = 950;
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(start + (end - start) * eased));
      if (p >= 1) clearInterval(id);
    }, 24);
    return () => clearInterval(id);
  }, [arcLen, dashOffset, pct, score]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  const arcColor = score >= 80 ? colors.successLift : '#7FC5DD';

  return (
    <View style={styles.wrap}>
      <Svg width={190} height={106} viewBox="0 0 190 106">
        <Path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={13}
          strokeLinecap="round"
        />
        <AnimatedPath
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={arcColor}
          strokeWidth={13}
          strokeLinecap="round"
          strokeDasharray={`${arcLen}`}
          animatedProps={animatedProps}
        />
      </Svg>
      <View style={styles.center}>
        <View style={styles.scoreRow}>
          <Text style={styles.score}>{displayScore}</Text>
          <Text style={styles.denom}>/100</Text>
        </View>
        <View style={styles.gradePill}>
          <Text style={[styles.gradeText, { color: arcColor }]}>Grade {grade}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 190,
    height: 116,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  center: {
    position: 'absolute',
    bottom: 6,
    alignItems: 'center',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  score: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 38,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  denom: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13,
    color: 'rgba(214, 230, 246, 0.65)',
    marginLeft: 2,
  },
  gradePill: {
    marginTop: 2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  gradeText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10,
  },
});
