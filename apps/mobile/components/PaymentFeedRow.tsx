import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius } from '../constants/Spacing';
import { Shadows } from '../constants/Shadows';
import { PaymentItem } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';

interface PaymentFeedRowProps {
  item: PaymentItem;
  index: number;
}

export function PaymentFeedRow({ item, index }: PaymentFeedRowProps) {
  const { colors, isDark } = useTheme();

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 45).springify().damping(16)}
      layout={Layout.springify()}
      style={[
        styles.row,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        Shadows.card(isDark),
      ]}
    >
      <View
        style={[
          styles.iconBox,
          {
            backgroundColor: item.isOffer ? colors.successBg : colors.accentSoft,
          },
        ]}
      >
        <Ionicons
          name={item.isOffer ? 'sparkles' : 'wallet-outline'}
          size={17}
          color={item.isOffer ? colors.success : colors.accent}
        />
      </View>

      <View style={styles.main}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.sub, { color: colors.faint }]} numberOfLines={1}>
          {item.vpa} · {item.timestamp}
        </Text>
      </View>

      <Text
        style={[
          styles.amount,
          { color: item.isOffer || item.amount >= 150 ? colors.success : colors.text },
        ]}
      >
        +₹{Math.round(item.amount).toLocaleString('en-IN')}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13.5,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
    marginTop: 2,
  },
  amount: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
});
