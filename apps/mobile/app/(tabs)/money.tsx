import React from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { Shadows } from '../../constants/Shadows';
import { formatINR, useAppStore, useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { useCreditQuery, useSettlementDetectiveQuery } from '../../hooks/useApi';
import { apiService } from '../../services/api';
import { GaugeArc } from '../../components/GaugeArc';
import { CashFlowBars } from '../../components/CashFlowBars';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { Button } from '../../components/ui/Button';

export default function MoneyScreen() {
  const t = useT();
  const { colors, isDark } = useTheme();

  const creditScore = useAppStore((s) => s.creditScore);
  const creditLimit = useAppStore((s) => s.creditLimit);
  const creditFileStatus = useAppStore((s) => s.creditFileStatus);
  const setCreditFileStatus = useAppStore((s) => s.setCreditFileStatus);
  const upgradeCreditAfterFile = useAppStore((s) => s.upgradeCreditAfterFile);
  const showToast = useAppStore((s) => s.showToast);
  const backendLive = useAppStore((s) => s.backendLive);

  const creditQuery = useCreditQuery();
  const settlementsQuery = useSettlementDetectiveQuery();
  const lang = useAppStore((s) => s.lang);
  const report = creditQuery.data?.data;
  const detective = settlementsQuery.data?.data;

  const displayScore =
    creditFileStatus === 'done' ? Math.max(creditScore, 82) : report?.score ?? creditScore;
  const displayLimit =
    creditFileStatus === 'done' ? Math.max(creditLimit, 450000) : report?.loan_limit ?? creditLimit;

  const cashFlow = report?.cash_flow ?? [
    { month: 'Sep', revenue: 89000, transactions: 1840, avg_daily: 2966 },
    { month: 'Oct', revenue: 98000, transactions: 2010, avg_daily: 3161 },
    { month: 'Nov', revenue: 105000, transactions: 2180, avg_daily: 3500 },
  ];

  const checklist = [
    { label: t('ck1'), detail: t('ck1s'), passed: true },
    { label: t('ck2'), detail: t('ck2s'), passed: true },
    { label: t('ck3'), detail: t('ck3s'), passed: true },
    {
      label: t('ck4'),
      detail: creditFileStatus === 'done' ? 'Verified ✓' : t('ck4s'),
      passed: creditFileStatus === 'done',
    },
  ];

  const handleBuildPdf = async () => {
    if (creditFileStatus === 'running') return;
    setCreditFileStatus('running');
    showToast(t('money.genrun'), 'warn');

    await apiService.confirmAgentAction('generate_credit_file', { period_days: 90 });

    setTimeout(() => {
      upgradeCreditAfterFile();
      showToast(t('t.fileDone'), 'ok');
    }, 1600);
  };

  const handleDownloadPdf = async () => {
    const pdfUrl = apiService.getCreditPdfUrl();
    if (!backendLive) {
      showToast(t('err.friendly'), 'warn');
      return;
    }
    if (Platform.OS === 'web') {
      Linking.openURL(pdfUrl);
      return;
    }
    try {
      const target = new File(Paths.document, 'vyapaar_cashflow.pdf');
      const downloaded = await File.downloadFileAsync(pdfUrl, target, { idempotent: true });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType: 'application/pdf',
          dialogTitle: t('money.file'),
        });
      }
    } catch {
      Linking.openURL(pdfUrl);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Credit Score Hero */}
        <Animated.View
          entering={FadeInDown.duration(320)}
          style={[
            styles.scoreCard,
            {
              backgroundColor: colors.heroBgStart,
              borderColor: colors.heroBorder,
            },
            Shadows.hero(isDark),
          ]}
        >
          <View style={styles.scoreHead}>
            <Ionicons name="speedometer" size={14} color="rgba(199,220,240,0.72)" />
            <Text style={styles.scoreHeadText}>{t('money.score')}</Text>
          </View>

          <GaugeArc
            score={displayScore}
            grade={displayScore >= 80 ? 'A' : report?.grade ?? 'B'}
          />

          <Text style={styles.limitText}>
            {t('money.limit')}:{' '}
            <Text style={{ color: colors.successLift, fontFamily: FontFamily.uiExtra }}>
              {formatINR(displayLimit)}
            </Text>
          </Text>
          <Text style={styles.basisText}>{t('money.basis')}</Text>

          <View style={styles.deltaPill}>
            <Text style={[styles.deltaText, { color: colors.successLift }]}>
              {creditFileStatus === 'done'
                ? '▲ +4 · GST + PDF verified'
                : '▲ +2 this week'}
            </Text>
          </View>
        </Animated.View>

        {/* Settlement Detective: Mera paisa kahan hai? */}
        {detective && (
          <Card style={styles.sectionCard}>
            <View style={styles.cardHead}>
              <Text style={[styles.cardHeadTitle, { color: colors.accent }]}>
                {t('settle.title')}
              </Text>
              <Chip variant="dim" label={`XX${detective.bank_account_last4}`} />
            </View>
            <View style={styles.settleGrid}>
              <View style={[styles.settleCell, { backgroundColor: colors.successBg }]}>
                <Text style={[styles.settleLbl, { color: colors.success }]}>{t('settle.settled')}</Text>
                <Text style={[styles.settleVal, { color: colors.text }]}>
                  {formatINR(detective.settled_total)}
                </Text>
              </View>
              <View style={[styles.settleCell, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.settleLbl, { color: colors.accent }]}>{t('settle.transit')}</Text>
                <Text style={[styles.settleVal, { color: colors.text }]}>
                  {formatINR(detective.in_transit_total)}
                </Text>
              </View>
              <View style={[styles.settleCell, { backgroundColor: colors.warningBg }]}>
                <Text style={[styles.settleLbl, { color: colors.warning }]}>{t('settle.hold')}</Text>
                <Text style={[styles.settleVal, { color: colors.text }]}>
                  {formatINR(detective.on_hold_total)}
                </Text>
              </View>
            </View>
            <Text style={[styles.settleSummary, { color: colors.sub }]}>
              {lang === 'hi' ? detective.summary_hi : detective.summary_en}
            </Text>
          </Card>
        )}

        {/* Cash Flow Trend */}
        <Card style={styles.sectionCard}>
          <View style={styles.cardHead}>
            <Text style={[styles.cardHeadTitle, { color: colors.faint }]}>
              {t('money.cash')}
            </Text>
            <Chip variant="up" label={`+17% ${t('money.growth')}`} />
          </View>
          <CashFlowBars data={cashFlow} />
        </Card>

        {/* Lender File PDF */}
        <Card style={styles.fileCard}>
          <View style={[styles.fileIconBox, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="document-text" size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fileTitle, { color: colors.text }]}>{t('money.file')}</Text>
            <Text style={[styles.fileSub, { color: colors.faint }]}>
              {creditFileStatus === 'done' ? t('money.gendone') : t('money.filesub')}
            </Text>
          </View>
          {creditFileStatus === 'idle' && (
            <Button
              label={t('money.gen')}
              compact
              onPress={handleBuildPdf}
              icon={<Ionicons name="sparkles" size={14} color="#FFFFFF" />}
            />
          )}
          {creditFileStatus === 'running' && (
            <Button
              label={t('money.genrun')}
              variant="ghost"
              compact
              loading
              onPress={() => {}}
            />
          )}
          {creditFileStatus === 'done' && (
            <Button
              label={t('money.genview')}
              variant="mint"
              compact
              onPress={handleDownloadPdf}
              icon={<Ionicons name="eye" size={14} color="#FFFFFF" />}
            />
          )}
        </Card>

        {/* Checklist */}
        <Card style={styles.sectionCard} padded={false}>
          <View style={styles.checklistHeader}>
            <Text style={[styles.cardHeadTitle, { color: colors.faint }]}>
              {t('money.checklist')}
            </Text>
          </View>
          {checklist.map((item, idx) => (
            <Animated.View
              key={item.label}
              entering={FadeInDown.delay(idx * 90)}
              style={[
                styles.checkRow,
                idx < checklist.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.checkIcon,
                  {
                    backgroundColor: item.passed ? colors.successBg : colors.warningBg,
                  },
                ]}
              >
                <Ionicons
                  name={item.passed ? 'checkmark' : 'time-outline'}
                  size={15}
                  color={item.passed ? colors.success : colors.warning}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.checkTitle, { color: colors.text }]}>{item.label}</Text>
                <Text style={[styles.checkSub, { color: colors.faint }]}>{item.detail}</Text>
              </View>
              {!item.passed && <Chip variant="warn" label={t('stat.pending')} />}
            </Animated.View>
          ))}
        </Card>

        {/* Offer via Paytm's Lending Partners (Demo) */}
        <View
          style={[
            styles.loanCard,
            { backgroundColor: colors.successBg, borderColor: colors.success },
          ]}
        >
          <View style={styles.loanHead}>
            <View style={[styles.loanIcon, { backgroundColor: colors.card }]}>
              <Ionicons name="wallet" size={20} color={colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.loanTitle, { color: colors.text }]}>
                {t('money.loan')} · {formatINR(displayLimit)}
              </Text>
              <Text style={[styles.loanSub, { color: colors.sub }]}>
                {t('money.loansub')}
              </Text>
            </View>
          </View>
          <Button
            label={`${t('money.apply')} →`}
            variant="mint"
            onPress={() => showToast(t('money.applyDemoToast'), 'ok')}
            style={{ marginTop: 14 }}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  scoreCard: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 8,
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  scoreHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scoreHeadText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: 'rgba(199, 220, 240, 0.72)',
  },
  limitText: {
    fontFamily: FontFamily.uiSemi,
    fontSize: 13.5,
    color: 'rgba(214, 230, 246, 0.85)',
    marginTop: 10,
  },
  basisText: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    color: 'rgba(214, 230, 246, 0.65)',
    marginTop: 3,
  },
  deltaPill: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(110, 231, 183, 0.16)',
  },
  deltaText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11.5,
  },
  sectionCard: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
  },
  settleGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  settleCell: {
    flex: 1,
    padding: 9,
    borderRadius: Radius.sm,
  },
  settleLbl: {
    fontFamily: FontFamily.uiBold,
    fontSize: 10,
  },
  settleVal: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  settleSummary: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 10,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeadTitle: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  fileCard: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fileIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileTitle: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14,
  },
  fileSub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    marginTop: 2,
  },
  checklistHeader: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  checkIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkTitle: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13.5,
  },
  checkSub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    marginTop: 2,
  },
  loanCard: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
    padding: 18,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  loanHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  loanIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loanTitle: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
  },
  loanSub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 12,
    marginTop: 2,
  },
});
