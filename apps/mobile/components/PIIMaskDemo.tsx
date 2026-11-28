import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Card } from './ui/Card';
import { Switch } from './ui/Switch';

export function PIIMaskDemo() {
  const t = useT();
  const { colors } = useTheme();
  const masked = useAppStore((s) => s.piiMasked);
  const togglePiiMask = useAppStore((s) => s.togglePiiMask);

  return (
    <Card style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.textCol}>
          <Text style={[styles.title, { color: colors.text }]}>{t('trust.mask')}</Text>
          <Text style={[styles.sub, { color: colors.faint }]}>{t('trust.masks')}</Text>
        </View>
        <Switch value={masked} onToggle={togglePiiMask} />
      </View>

      <Animated.View
        key={masked ? 'masked' : 'raw'}
        entering={FadeIn.duration(220)}
        style={[
          styles.terminal,
          {
            backgroundColor: colors.terminalBg,
            borderColor: colors.terminalBorder,
          },
        ]}
      >
        <Text style={[styles.termHeader, { color: masked ? '#7FC5DD' : '#F87171' }]}>
          {masked ? t('trust.masked') : t('trust.raw')}
        </Text>
        <Text style={styles.termLine}>
          phone:{' '}
          <Text style={{ color: masked ? '#7FC5DD' : '#F87171', fontWeight: '700' }}>
            {masked ? '98•••••321' : '9876543210'}
          </Text>
        </Text>
        <Text style={styles.termLine}>
          vpa:{' '}
          <Text style={{ color: masked ? '#7FC5DD' : '#F87171', fontWeight: '700' }}>
            {masked ? 'priya•••582@ptyes' : 'priya.shah582@ptyes'}
          </Text>
        </Text>
        <Text style={styles.termLine}>
          order:{' '}
          <Text style={{ color: masked ? '#7FC5DD' : '#F87171', fontWeight: '700' }}>
            {masked ? 'OFF•••7721' : 'OFF-2026-7721'}
          </Text>
        </Text>
      </Animated.View>

      <View style={styles.noteRow}>
        <Ionicons
          name={masked ? 'shield-checkmark' : 'warning-outline'}
          size={14}
          color={masked ? colors.success : colors.warning}
        />
        <Text style={[styles.noteText, { color: colors.faint }]}>
          {masked
            ? 'AI never sees raw customer numbers ✓'
            : 'Raw mode preview — keep masking ON for safety'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    marginTop: 2,
  },
  terminal: {
    marginTop: 14,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 5,
  },
  termHeader: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  termLine: {
    fontFamily: FontFamily.mono,
    fontSize: 12,
    color: 'rgba(226, 232, 240, 0.85)',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  noteText: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
  },
});
