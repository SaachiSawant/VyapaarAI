import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { FontFamily } from '../constants/Typography';
import { useTheme } from '../hooks/useTheme';

interface BarItem {
  month: string;
  revenue: number;
}

function AnimatedBar({
  item,
  maxRev,
  index,
  isLast,
}: {
  item: BarItem;
  maxRev: number;
  index: number;
  isLast: boolean;
}) {
  const { colors } = useTheme();
  const targetHeight = Math.max(24, Math.round((item.revenue / Math.max(maxRev, 1)) * 78));
  const h = useSharedValue(4);

  useEffect(() => {
    h.value = withDelay(
      index * 150,
      withSpring(targetHeight, { damping: 14, stiffness: 120 })
    );
  }, [h, index, targetHeight]);

  const animStyle = useAnimatedStyle(() => ({
    height: h.value,
  }));

  return (
    <View style={styles.col}>
      <Text style={[styles.amt, { color: colors.sub }]}>
        ₹{Math.round(item.revenue / 1000)}K
      </Text>
      <View style={styles.barSlot}>
        <Animated.View
          style={[
            styles.bar,
            {
              backgroundColor: isLast ? colors.success : colors.accent,
            },
            animStyle,
          ]}
        />
      </View>
      <Text style={[styles.month, { color: colors.faint }]}>{item.month}</Text>
    </View>
  );
}

export function CashFlowBars({ data }: { data: BarItem[] }) {
  const maxRev = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <View style={styles.wrap}>
      {data.map((d, i) => (
        <AnimatedBar
          key={d.month}
          item={d}
          maxRev={maxRev}
          index={i}
          isLast={i === data.length - 1}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
    height: 122,
    marginTop: 14,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  barSlot: {
    height: 82,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginVertical: 5,
  },
  bar: {
    width: '62%',
    maxWidth: 42,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  amt: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  month: {
    fontFamily: FontFamily.uiBold,
    fontSize: 10.5,
  },
});
