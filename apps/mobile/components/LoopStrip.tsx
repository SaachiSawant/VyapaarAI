import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';

interface LoopStripProps {
  activeStep?: number;
}

export function LoopStrip({ activeStep = 3 }: LoopStripProps) {
  const t = useT();
  const { colors } = useTheme();

  const steps = [
    t('step.sense'),
    t('step.reason'),
    t('step.act'),
    t('step.you'),
    t('step.verify'),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[
        styles.strip,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      contentContainerStyle={styles.content}
    >
      <Ionicons name="sparkles" size={14} color={colors.accent} />
      {steps.map((s, idx) => {
        const isActive = idx === activeStep;
        const isPast = idx < activeStep;
        return (
          <React.Fragment key={s}>
            <View
              style={[
                styles.stepPill,
                isActive && { backgroundColor: colors.accentSoft },
              ]}
            >
              <Text
                style={[
                  styles.stepText,
                  {
                    color: isActive
                      ? colors.accent
                      : isPast
                      ? colors.success
                      : colors.faint,
                  },
                ]}
              >
                {s}
              </Text>
            </View>
            {idx < steps.length - 1 && (
              <Ionicons name="chevron-forward" size={12} color={colors.faint} />
            )}
          </React.Fragment>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    maxHeight: 46,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stepPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stepText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
