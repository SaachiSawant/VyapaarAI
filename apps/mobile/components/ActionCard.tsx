import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { ActionStatus, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Card } from './ui/Card';
import { Button } from './ui/Button';

export interface ActionEvidence {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}

export interface ActionImpactMetric {
  value: string;
  label: string;
}

interface ActionCardProps {
  title: string;
  subtitle: string;
  reasoning: string;
  status: ActionStatus;
  badgeIcon: keyof typeof Ionicons.glyphMap;
  tone: 'amber' | 'cyan' | 'mint';
  evidence: ActionEvidence[];
  impacts: ActionImpactMetric[];
  approveLabel: string;
  onApprove?: () => void;
  onDecline?: () => void;
  runningBanner?: React.ReactNode;
  doneBannerText?: string;
  index?: number;
}

export function ActionCard({
  title,
  subtitle,
  reasoning,
  status,
  badgeIcon,
  tone,
  evidence,
  impacts,
  approveLabel,
  onApprove,
  onDecline,
  runningBanner,
  doneBannerText,
  index = 0,
}: ActionCardProps) {
  const t = useT();
  const { colors } = useTheme();
  const [whyOpen, setWhyOpen] = useState(false);

  const tonePalette = (() => {
    if (tone === 'amber') {
      return { bg: colors.warningBg, fg: colors.warning, border: colors.warning };
    }
    if (tone === 'mint') {
      return { bg: colors.successBg, fg: colors.success, border: colors.success };
    }
    return { bg: colors.accentSoft, fg: colors.accent, border: colors.accent };
  })();

  const activeStep = status === 'pending' ? 3 : status === 'running' ? 3 : 4;
  const stepLabels = [t('step.sense'), t('step.reason'), t('step.act'), t('step.you'), t('step.verify')];

  return (
    <Animated.View entering={FadeInDown.delay(index * 70).springify()}>
      <Card style={styles.card} accentLeft={tonePalette.border}>
        <View style={styles.head}>
          <View style={[styles.badge, { backgroundColor: tonePalette.bg }]}>
            <Ionicons name={badgeIcon} size={19} color={tonePalette.fg} />
          </View>
          <View style={styles.headText}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.sub, { color: colors.faint }]}>{subtitle}</Text>
          </View>
        </View>

        <View style={styles.evidenceRow}>
          {evidence.map((ev, i) => (
            <View
              key={i}
              style={[
                styles.evChip,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name={ev.icon} size={12} color={colors.accent} />
              <Text style={[styles.evText, { color: colors.sub }]}>{ev.label}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.impactRow, { borderTopColor: colors.borderStrong }]}>
          {impacts.map((imp, i) => (
            <View key={i} style={styles.impactCol}>
              <Text style={[styles.impactVal, { color: colors.text }]}>{imp.value}</Text>
              <Text style={[styles.impactLbl, { color: colors.faint }]}>{imp.label}</Text>
            </View>
          ))}
        </View>

        {status === 'pending' && (
          <>
            <View style={styles.btnRow}>
              <Pressable
                onPress={() => setWhyOpen((v) => !v)}
                style={[
                  styles.whyBtn,
                  { backgroundColor: colors.surface, borderColor: colors.borderStrong },
                ]}
              >
                <Ionicons
                  name={whyOpen ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={colors.accent}
                />
                <Text style={[styles.whyBtnText, { color: colors.text }]}>{t('why')}</Text>
              </Pressable>

              {onApprove && (
                <Button
                  label={approveLabel}
                  onPress={onApprove}
                  compact
                  style={styles.approveBtn}
                  icon={<Ionicons name="flash" size={15} color="#FFFFFF" />}
                />
              )}
            </View>

            {onDecline && (
              <Pressable onPress={onDecline} style={styles.declineRow}>
                <Text style={[styles.declineText, { color: colors.faint }]}>{t('act.decline')}</Text>
              </Pressable>
            )}
          </>
        )}

        {whyOpen && (
          <View
            style={[
              styles.whyBox,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            <Text style={[styles.whyText, { color: colors.text }]}>{reasoning}</Text>
          </View>
        )}

        {status === 'running' && runningBanner}

        {status === 'done' && doneBannerText && (
          <View
            style={[
              styles.doneBox,
              { backgroundColor: colors.successBg, borderColor: colors.success },
            ]}
          >
            <Ionicons name="checkmark-circle" size={17} color={colors.success} />
            <Text style={[styles.doneText, { color: colors.success }]}>{doneBannerText}</Text>
          </View>
        )}

        <View style={styles.stepperWrap}>
          <View style={styles.stepLabelsRow}>
            {stepLabels.map((lbl, i) => (
              <Text
                key={lbl}
                style={[
                  styles.stepLbl,
                  { color: i <= activeStep ? colors.accent : colors.faint },
                ]}
              >
                {lbl}
              </Text>
            ))}
          </View>
          <View style={styles.stepBarRow}>
            {stepLabels.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.stepBar,
                  {
                    backgroundColor:
                      i < activeStep
                        ? colors.accent
                        : i === activeStep
                        ? colors.accentSoft
                        : colors.border,
                  },
                ]}
              />
            ))}
          </View>
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenPad,
    marginBottom: 12,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  badge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 15,
    lineHeight: 20,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    marginTop: 2,
  },
  evidenceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  evChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  evText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11,
  },
  impactRow: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  impactCol: {
    flex: 1,
  },
  impactVal: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  impactLbl: {
    fontFamily: FontFamily.uiBold,
    fontSize: 9.5,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  whyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  whyBtnText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
  },
  approveBtn: {
    flex: 1,
  },
  declineRow: {
    alignSelf: 'flex-end',
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  declineText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  whyBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  whyText: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 13,
    lineHeight: 20,
  },
  doneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 11,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  doneText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
    flex: 1,
    lineHeight: 18,
  },
  stepperWrap: {
    marginTop: 14,
  },
  stepLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  stepLbl: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 8.5,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepBarRow: {
    flexDirection: 'row',
    gap: 4,
  },
  stepBar: {
    flex: 1,
    height: 4,
    borderRadius: 99,
  },
});
