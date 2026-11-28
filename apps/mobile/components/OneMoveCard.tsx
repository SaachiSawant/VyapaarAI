import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { Shadows } from '../constants/Shadows';
import { formatINR, useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';

interface OneMoveCardProps {
  onPressReview: () => void;
}

export function OneMoveCard({ onPressReview }: OneMoveCardProps) {
  const t = useT();
  const { colors, isDark } = useTheme();
  const offerStatus = useAppStore((s) => s.offerStatus);
  const offerRedemptions = useAppStore((s) => s.offerRedemptions);
  const offerRecovered = useAppStore((s) => s.offerRecovered);

  const isDone = offerStatus === 'done';
  const isRunning = offerStatus === 'running';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isDone ? colors.success : colors.accent,
        },
        Shadows.card(isDark),
      ]}
    >
      <View style={styles.tagRow}>
        <Ionicons name="sparkles" size={13} color={colors.accent} />
        <Text style={[styles.tag, { color: colors.accent }]}>{t('om.tag')}</Text>
      </View>

      <Text style={[styles.title, { color: colors.text }]}>{t('om.title')}</Text>
      <Text style={[styles.sub, { color: colors.sub }]}>{t('om.sub')}</Text>

      <View style={styles.impactRow}>
        <Chip
          variant="cyan"
          label={`${t('om.impact1')}: ${isDone ? formatINR(2143) : '₹1,920'}`}
        />
        <Chip variant="dim" label={`${t('om.impact2')}: 214`} />
        <Chip variant="dim" label={`${t('om.impact3')}: 0s`} />
      </View>

      {isRunning && (
        <View
          style={[
            styles.liveBox,
            { backgroundColor: colors.successBg, borderColor: colors.success },
          ]}
        >
          <Ionicons name="flash" size={16} color={colors.success} />
          <Text style={[styles.liveCount, { color: colors.success }]}>{offerRedemptions}</Text>
          <Text style={[styles.liveText, { color: colors.text }]}>
            {t('a1.running')} · {formatINR(offerRecovered)}
          </Text>
        </View>
      )}

      {isDone ? (
        <View
          style={[
            styles.doneStrip,
            { backgroundColor: colors.successBg, borderColor: colors.success },
          ]}
        >
          <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          <Text style={[styles.doneText, { color: colors.success }]}>{t('a1.done')}</Text>
        </View>
      ) : (
        !isRunning && (
          <Button
            label={t('om.cta')}
            onPress={onPressReview}
            icon={<Ionicons name="flash" size={17} color="#FFFFFF" />}
            style={styles.cta}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenPad,
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    padding: 18,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tag: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 17.5,
    lineHeight: 23,
    marginTop: 8,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  impactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
  },
  liveBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    padding: 11,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  liveCount: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  liveText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
  },
  doneStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 14,
    padding: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  doneText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
    flex: 1,
  },
  cta: {
    marginTop: 14,
  },
});
