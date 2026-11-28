import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { useAppStore, useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { Button } from '../../components/ui/Button';

type CustStage = 'notif' | 'paying' | 'paid';

export default function CustomerModalScreen() {
  const t = useT();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const recordCustomerPayment = useAppStore((s) => s.recordCustomerPayment);
  const triggerConfetti = useAppStore((s) => s.triggerConfetti);
  const showToast = useAppStore((s) => s.showToast);

  const [stage, setStage] = useState<CustStage>('notif');

  const handlePay = () => {
    if (stage !== 'notif') return;
    setStage('paying');
    setTimeout(() => {
      setStage('paid');
      recordCustomerPayment(94);
      triggerConfetti();
      showToast(t('t.paid'), 'ok');
    }, 1400);
  };

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.bg, paddingTop: Math.max(insets.top, 12) },
      ]}
    >
      <View style={styles.modalHeader}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
          <Text style={[styles.backText, { color: colors.text }]}>{t('loop.back')}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>{t('loop.title')}</Text>
        <View
          style={[
            styles.noteBox,
            { backgroundColor: colors.accentSoft, borderColor: colors.accent },
          ]}
        >
          <Ionicons name="information-circle" size={16} color={colors.accent} />
          <Text style={[styles.noteText, { color: colors.sub }]}>{t('loop.sub')}</Text>
        </View>

        {/* Simulated Customer Phone */}
        <View style={styles.phoneShell}>
          <View style={styles.notch} />
          <View style={styles.phoneScreen}>
            <View style={styles.statusBar}>
              <Text style={styles.statusTxt}>7:02 PM</Text>
              <Text style={styles.statusTxt}>5G · 100%</Text>
            </View>

            {stage === 'notif' && (
              <Animated.View entering={FadeInDown.springify()}>
                <View style={styles.pushCard}>
                  <View style={styles.pushHead}>
                    <View style={styles.paytmBadge}>
                      <Text style={styles.paytmLetter}>P</Text>
                    </View>
                    <Text style={styles.pushApp}>Paytm</Text>
                    <Text style={styles.pushTime}>now</Text>
                  </View>
                  <Text style={styles.pushTitle}>{t('cust.notif.title')}</Text>
                  <Text style={styles.pushBody}>{t('cust.notif.body')}</Text>
                </View>

                <View style={styles.waBubble}>
                  <Text style={styles.waText}>{t('cust.wa')}</Text>
                  <Text style={styles.waTime}>✓✓ 7:02 PM</Text>
                </View>

                <View style={styles.coupon}>
                  <View>
                    <Text style={styles.couponOff}>15%</Text>
                    <Text style={styles.couponSub}>{t('cust.coupon.sub')}</Text>
                  </View>
                  <Text style={styles.couponInfo}>{t('cust.coupon.info')}</Text>
                </View>

                <Pressable onPress={handlePay} style={styles.claimBtn}>
                  <Ionicons name="wallet" size={17} color="#016FD8" />
                  <Text style={styles.claimText}>{t('cust.coupon.cta')}</Text>
                </Pressable>
              </Animated.View>
            )}

            {stage === 'paying' && (
              <Animated.View entering={FadeInDown} style={styles.paySheet}>
                <ActivityIndicator size="large" color="#01BAF2" />
                <Text style={styles.payAmt}>₹94</Text>
                <Text style={styles.paySub}>{t('cust.paying')}</Text>
                <View style={styles.vpaBox}>
                  <Text style={styles.vpaTxt}>laxmikirana@ptyes · UPI</Text>
                </View>
              </Animated.View>
            )}

            {stage === 'paid' && (
              <Animated.View entering={ZoomIn.springify()} style={styles.paidWrap}>
                <View style={styles.paidCircle}>
                  <Ionicons name="checkmark" size={32} color="#FFFFFF" />
                </View>
                <Text style={styles.paidTitle}>{t('loop.paid')}</Text>
                <Text style={styles.paidSub}>₹94 · UPI · {t('cust.saved')}</Text>

                <View style={styles.syncBadge}>
                  <Text style={styles.syncText}>↻ {t('loop.updated')}</Text>
                </View>

                <Pressable
                  onPress={() => setStage('notif')}
                  style={styles.replayBtn}
                >
                  <Text style={styles.replayText}>Replay Customer Demo</Text>
                </Pressable>
              </Animated.View>
            )}
          </View>
        </View>

        <View
          style={[
            styles.loopBanner,
            { backgroundColor: colors.successBg, borderColor: colors.success },
          ]}
        >
          <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          <Text style={[styles.loopBannerTxt, { color: colors.text }]}>
            {t('loop.banner')}
          </Text>
        </View>

        <Button
          label={t('loop.back')}
          variant="ghost"
          onPress={() => router.back()}
          style={styles.backMainBtn}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  modalHeader: {
    paddingHorizontal: Spacing.screenPad,
    paddingBottom: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  backText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: Spacing.screenPad,
    paddingBottom: 32,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 20,
    marginTop: 4,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  noteText: {
    flex: 1,
    fontFamily: FontFamily.uiMedium,
    fontSize: 12,
    lineHeight: 17,
  },
  phoneShell: {
    marginTop: 16,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 330,
    borderRadius: 34,
    backgroundColor: '#101828',
    padding: 12,
  },
  notch: {
    width: 82,
    height: 18,
    borderRadius: 99,
    backgroundColor: '#0A0F1A',
    alignSelf: 'center',
    marginBottom: 10,
  },
  phoneScreen: {
    borderRadius: 24,
    backgroundColor: '#EDF4FF',
    minHeight: 370,
    padding: 14,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  statusTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 10,
    color: '#5A6B8C',
  },
  pushCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 12,
  },
  pushHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  paytmBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#012F70',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paytmLetter: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 11,
  },
  pushApp: {
    fontWeight: '800',
    fontSize: 11,
    color: '#5A6B8C',
  },
  pushTime: {
    fontSize: 10,
    color: '#9AA8C4',
    marginLeft: 'auto',
  },
  pushTitle: {
    fontWeight: '800',
    fontSize: 13,
    color: '#16233D',
    marginTop: 7,
  },
  pushBody: {
    fontSize: 11.5,
    color: '#5A6B8C',
    marginTop: 2,
  },
  waBubble: {
    marginTop: 10,
    borderRadius: 14,
    borderTopLeftRadius: 4,
    backgroundColor: '#DCF8C6',
    padding: 11,
  },
  waText: {
    fontSize: 11.5,
    color: '#1E3A24',
    lineHeight: 17,
  },
  waTime: {
    fontSize: 9.5,
    color: '#5E8A6B',
    textAlign: 'right',
    marginTop: 4,
  },
  coupon: {
    marginTop: 10,
    borderRadius: 15,
    backgroundColor: '#016FD8',
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  couponOff: {
    fontWeight: '900',
    fontSize: 22,
    color: '#FFFFFF',
  },
  couponSub: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
  },
  couponInfo: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
    lineHeight: 16,
  },
  claimBtn: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  claimText: {
    color: '#016FD8',
    fontWeight: '800',
    fontSize: 13,
  },
  paySheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    marginTop: 32,
    alignItems: 'center',
  },
  payAmt: {
    fontWeight: '900',
    fontSize: 32,
    color: '#16233D',
    marginTop: 12,
  },
  paySub: {
    fontSize: 12,
    color: '#5A6B8C',
    marginTop: 4,
  },
  vpaBox: {
    backgroundColor: '#EEF3FB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 14,
  },
  vpaTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#5A6B8C',
  },
  paidWrap: {
    alignItems: 'center',
    marginTop: 28,
  },
  paidCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paidTitle: {
    fontWeight: '800',
    fontSize: 16,
    color: '#16233D',
    marginTop: 12,
  },
  paidSub: {
    fontSize: 12,
    color: '#5A6B8C',
    marginTop: 4,
  },
  syncBadge: {
    marginTop: 14,
    backgroundColor: '#E8F9EF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFE9D0',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  syncText: {
    color: '#0D8A52',
    fontWeight: '700',
    fontSize: 12,
  },
  replayBtn: {
    marginTop: 14,
    backgroundColor: '#01BAF2',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  replayText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  loopBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 16,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  loopBannerTxt: {
    flex: 1,
    fontFamily: FontFamily.uiSemi,
    fontSize: 12.5,
    lineHeight: 18,
  },
  backMainBtn: {
    marginTop: 14,
  },
});
