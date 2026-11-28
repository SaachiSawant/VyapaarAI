import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Card } from './ui/Card';

interface TranscriptCardProps {
  lines: string[];
  activeIdx: number;
  isPlaying: boolean;
}

export function TranscriptCard({ lines, activeIdx, isPlaying }: TranscriptCardProps) {
  const t = useT();
  const { colors } = useTheme();

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text style={[styles.label, { color: colors.faint }]}>{t('brief.transcript')}</Text>
        {isPlaying && (
          <Text style={[styles.playingTag, { color: colors.accent }]}>● {t('brief.pause')}</Text>
        )}
      </View>

      <View style={styles.lines}>
        {lines.map((line, i) => {
          const isHl = isPlaying && i === activeIdx;
          return (
            <View
              key={i}
              style={[
                styles.lineBox,
                isHl && { backgroundColor: colors.accentSoft },
              ]}
            >
              <Text
                style={[
                  styles.lineText,
                  {
                    color: isHl ? colors.text : colors.sub,
                    fontFamily: isHl ? FontFamily.uiBold : FontFamily.uiMedium,
                  },
                ]}
              >
                {line}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  label: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  playingTag: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  lines: {
    gap: 6,
  },
  lineBox: {
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  lineText: {
    fontSize: 14.5,
    lineHeight: 22,
  },
});
