import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontFamily } from '../../constants/Typography';
import { useTheme } from '../../hooks/useTheme';

interface BadgeProps {
  count: number;
  tone?: 'warn' | 'error';
}

export function Badge({ count, tone = 'warn' }: BadgeProps) {
  const { colors } = useTheme();
  if (count <= 0) return null;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: tone === 'error' ? colors.error : '#D97706',
          borderColor: colors.card,
        },
      ]}
    >
      <Text style={styles.text}>{count > 9 ? '9+' : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  text: {
    color: '#FFFFFF',
    fontFamily: FontFamily.uiExtra,
    fontSize: 9.5,
  },
});
