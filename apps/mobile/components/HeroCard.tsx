import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { Shadows } from '../constants/Shadows';
import { formatINR, useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Chip } from './ui/Chip';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface HeroCardProps {
  changePct?: number;
  alertCount?: number;
}

export function HeroCard({ changePct = 12, alertCount = 2 }: HeroCardProps) {
  const t = useT();
  const { colors, isDark } = useTheme();
  const revenue = useAppStore((s) => s.revenue);
  const weeklyRevenue = useAppStore((s) => s.weeklyRevenue);
  const customers = useAppStore((s) => s.customers);
  const offerRedemptions = useAppStore((s) => s.offerRedemptions);
  const offerStatus = useAppStore((s) => s.offerStatus);
  const avgTicket = useAppStore((s) => s.avgTicket);
  const upiShare = useAppStore((s) => s.upiShare);

  const [displayRev, setDisplayRev] = useState(Math.round(revenue * 0.88));

  // Smooth count-up animation whenever revenue changes
  useEffect(() => {
    const startVal = displayRev;
    const endVal = Math.round(revenue);
    if (startVal === endVal) return;

    const duration = 650;
    const startTime = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const p = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayRev(Math.round(startVal + (endVal - startVal) * eased));
      if (p >= 1) clearInterval(timer);
    }, 24);

    return () => clearInterval(timer);
  }, [revenue]);

  // Pulsing live dot
  const pulse = useSharedValue(1);
  const lineOffset = useSharedValue(420);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.5, { duration: 900, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.in(Easing.ease) })
      ),
      -1,
      false
    );
    lineOffset.value = withTiming(0, { duration: 1200, easing: Easing.out(Easing.cubic) });
  }, [lineOffset, pulse]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 1.7 - pulse.value * 0.5,
  }));

  const animatedLineProps = useAnimatedProps(() => ({
    strokeDashoffset: lineOffset.value,
  }));

  const totalCustomers = customers + (offerStatus !== 'pending' ? offerRedemptions : 0);

  return (
    <View
      style={[
        styles.hero,
        {
          backgroundColor: colors.heroBgStart,
          borderColor: colors.heroBorder,
        },
        Shadows.hero(isDark),
      ]}
    >
      <View style={styles.topRow}>
        <Text style={styles.label}>{t('hero.label')}</Text>
        <View style={styles.liveRow}>
          <View style={styles.dotWrap}>
            <Animated.View style={[styles.dotRing, { borderColor: colors.successLift }, dotStyle]} />
            <View style={[styles.dotCore, { backgroundColor: colors.successLift }]} />
          </View>
          <Text style={[styles.liveText, { color: colors.successLift }]}>{t('hero.live')}</Text>
        </View>
      </View>

      <View style={styles.amountRow}>
        <Text style={[styles.rs, { color: colors.accentLift }]}>₹</Text>
        <Text style={styles.amount}>{displayRev.toLocaleString('en-IN')}</Text>
      </View>

      <View style={styles.chipsRow}>
        <Chip
          onDarkHero
          variant="up"
          icon={<Ionicons name="trending-up" size={13} color={colors.successLift} />}
          label={`${changePct >= 0 ? '+' : ''}${Math.round(changePct)}% ${t('hero.vs')}`}
        />
        {alertCount > 0 && (
          <Chip
            onDarkHero
            variant="warn"
            icon={<Ionicons name="warning" size={12} color={colors.warningLift} />}
            label={`${alertCount} ${t('hero.alerts')}`}
          />
        )}
        <Chip
          onDarkHero
          variant="cyan"
          icon={<Ionicons name="trophy" size={12} color={colors.accentLift} />}
          label={t('hero.best')}
        />
      </View>

      <View style={styles.chartWrap}>
        <Svg width="100%" height={76} viewBox="0 0 340 80" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="heroGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="rgba(56, 152, 184, 0.48)" />
              <Stop offset="1" stopColor="rgba(56, 152, 184, 0.0)" />
            </LinearGradient>
          </Defs>
          <Path
            d="M0,66 L44,58 L88,62 L132,46 L176,52 L220,34 L264,28 L300,16 L340,10 L340,80 L0,80 Z"
            fill="url(#heroGrad)"
          />
          <AnimatedPath
            d="M0,66 L44,58 L88,62 L132,46 L176,52 L220,34 L264,28 L300,16 L340,10"
            fill="none"
            stroke="#58B7D6"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeDasharray="420"
            animatedProps={animatedLineProps}
          />
          <Circle cx="336" cy="11" r="4.5" fill="#7FC5DD" />
        </Svg>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{totalCustomers}</Text>
          <Text style={styles.statLbl}>{t('hero.customers')}</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>₹{avgTicket}</Text>
          <Text style={styles.statLbl}>{t('hero.avg')}</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{upiShare}%</Text>
          <Text style={styles.statLbl}>{t('hero.upi')}</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: colors.successLift }]}>
            {formatINR(weeklyRevenue)}
          </Text>
          <Text style={styles.statLbl}>{t('hero.weekly')}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 8,
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: 'rgba(214, 230, 246, 0.7)',
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dotWrap: {
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotRing: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  dotCore: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  liveText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 0.9,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10,
  },
  rs: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 24,
    marginTop: 4,
    marginRight: 3,
  },
  amount: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 40,
    lineHeight: 44,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
  },
  chartWrap: {
    marginHorizontal: -20,
    marginTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.13)',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 13.5,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  statLbl: {
    fontFamily: FontFamily.uiBold,
    fontSize: 9,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: 'rgba(214, 230, 246, 0.62)',
    marginTop: 3,
    textAlign: 'center',
  },
});
