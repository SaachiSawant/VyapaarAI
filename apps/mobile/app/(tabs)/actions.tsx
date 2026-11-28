import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { formatINR, useAppStore, useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { useQueryClient } from '@tanstack/react-query';
import { useAnalyzeAgentMutation, useConfirmActionMutation } from '../../hooks/useApi';
import { apiService } from '../../services/api';
import { LoopStrip } from '../../components/LoopStrip';
import { ActionCard } from '../../components/ActionCard';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { Chip } from '../../components/ui/Chip';

export default function ActionsScreen() {
  const t = useT();
  const { colors } = useTheme();

  const offerStatus = useAppStore((s) => s.offerStatus);
  const setOfferStatus = useAppStore((s) => s.setOfferStatus);
  const offerRedemptions = useAppStore((s) => s.offerRedemptions);
  const offerRecovered = useAppStore((s) => s.offerRecovered);

  const reorderStatus = useAppStore((s) => s.reorderStatus);
  const setReorderStatus = useAppStore((s) => s.setReorderStatus);

  const triggerConfetti = useAppStore((s) => s.triggerConfetti);
  const showToast = useAppStore((s) => s.showToast);

  const queryClient = useQueryClient();
  const analyzeMutation = useAnalyzeAgentMutation();
  const confirmMutation = useConfirmActionMutation();

  const [activeSheet, setActiveSheet] = useState<'offer' | 'reorder' | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);

  const handleRunAnalyze = async () => {
    const res = await analyzeMutation.mutateAsync();
    if (res.data?.insight) {
      setAiInsight(res.data.insight);
      showToast(res.live ? '✓ Gemini AI updated store analysis' : t('err.friendly'), 'ok');
    }
  };

  const handleApproveOffer = async () => {
    if (offerStatus !== 'pending' || offerLoading) {
      setActiveSheet(null);
      return;
    }
    setOfferLoading(true);
    const waRes = await apiService.executeOfferLaunch(t('cust.wa'));
    queryClient.invalidateQueries({ queryKey: ['audit'] });
    queryClient.invalidateQueries({ queryKey: ['summary'] });
    setOfferLoading(false);
    setActiveSheet(null);
    setOfferStatus('running');
    triggerConfetti();
    showToast(
      waRes.live && !waRes.data.simulated
        ? '✓ Offer live & WhatsApp sent via Twilio!'
        : t('t.offerOn'),
      'ok'
    );
  };

  const handleApproveReorder = async () => {
    if (reorderStatus !== 'pending') {
      setActiveSheet(null);
      return;
    }
    await confirmMutation.mutateAsync({
      actionType: 'draft_reorder',
      actionData: {
        sku: 'AMUL_MILK_500',
        item_name: 'Amul Milk 500ml & Bread',
        supplier_name: 'Amul Distributor Delhi',
        supplier_phone: '9811122233',
        quantity: 200,
        delivery_day: 'tomorrow',
      },
    });
    const waRes = await apiService.sendWhatsApp(
      undefined,
      t('reorder.wa'),
      'draft_reorder'
    );
    setActiveSheet(null);
    setReorderStatus('done');
    triggerConfetti();
    showToast(
      waRes.live && !waRes.data.simulated
        ? '✓ Real WhatsApp sent via Twilio!'
        : t('t.reorderOn'),
      'ok'
    );
  };

  const pendingCount =
    (offerStatus === 'pending' ? 1 : 0) + (reorderStatus === 'pending' ? 1 : 0);

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>{t('act.title')}</Text>
            <Text style={[styles.sub, { color: colors.sub }]}>{t('act.sub')}</Text>
          </View>
          <Pressable
            onPress={handleRunAnalyze}
            disabled={analyzeMutation.isPending}
            style={[
              styles.refreshBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons
              name="sparkles"
              size={14}
              color={colors.accent}
            />
            <Text style={[styles.refreshTxt, { color: colors.accent }]}>
              {analyzeMutation.isPending ? t('act.analyzing') : t('act.refresh')}
            </Text>
          </Pressable>
        </View>

        <LoopStrip activeStep={pendingCount > 0 ? 3 : 4} />

        {aiInsight && (
          <View
            style={[
              styles.insightBanner,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            <Ionicons name="sparkles" size={16} color={colors.accent} />
            <Text style={[styles.insightText, { color: colors.text }]}>{aiInsight}</Text>
          </View>
        )}

        {/* Pending Approvals */}
        {pendingCount > 0 && (
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.faint }]}>
              {t('act.pending')}
            </Text>
            <Chip
              variant="warn"
              label={`${pendingCount} ${t('stat.pending')}`}
            />
          </View>
        )}

        {offerStatus === 'pending' && (
          <ActionCard
            index={0}
            title={t('a1.title')}
            subtitle="Offer Engine · Paytm + WhatsApp"
            reasoning={t('a1.reason')}
            status="pending"
            badgeIcon="sparkles"
            tone="amber"
            evidence={[
              { icon: 'time-outline', label: t('ev1') },
              { icon: 'trending-down', label: t('ev2') },
              { icon: 'people-outline', label: t('ev3') },
            ]}
            impacts={[
              { value: '₹1,920', label: t('om.impact1') },
              { value: '48', label: 'units' },
              { value: '214', label: t('om.impact2') },
            ]}
            approveLabel={t('approve')}
            onApprove={() => setActiveSheet('offer')}
            onDecline={() => {
              setOfferStatus('dismissed');
              apiService.dismissAgentAction('launch_offer');
              showToast(t('act.dismissed'), 'warn');
            }}
          />
        )}

        {reorderStatus === 'pending' && (
          <ActionCard
            index={1}
            title={t('a2.title')}
            subtitle="WhatsApp Reorder · Twilio"
            reasoning={t('a2.reason')}
            status="pending"
            badgeIcon="cube-outline"
            tone="amber"
            evidence={[
              { icon: 'cube-outline', label: t('ev4') },
              { icon: 'trending-up', label: t('ev5') },
              { icon: 'checkmark-done', label: t('ev6') },
            ]}
            impacts={[
              { value: '200', label: t('c.qty') },
              { value: '6 AM', label: t('c.delivery') },
              { value: '0', label: 'Stock-outs' },
            ]}
            approveLabel={t('approve2')}
            onApprove={() => setActiveSheet('reorder')}
            onDecline={() => {
              setReorderStatus('dismissed');
              apiService.dismissAgentAction('draft_reorder');
              showToast(t('act.dismissed'), 'warn');
            }}
          />
        )}

        {/* Running Section */}
        {offerStatus === 'running' && (
          <>
            <View style={styles.sectionHead}>
              <Text style={[styles.sectionTitle, { color: colors.faint }]}>
                {t('act.running')}
              </Text>
            </View>
            <ActionCard
              title={t('a1.title')}
              subtitle={t('a1.seen')}
              reasoning={t('a1.reason')}
              status="running"
              badgeIcon="flash"
              tone="cyan"
              evidence={[
                { icon: 'time-outline', label: t('ev1') },
                { icon: 'people-outline', label: t('ev3') },
              ]}
              impacts={[
                { value: String(offerRedemptions), label: t('a1.running') },
                { value: formatINR(offerRecovered), label: t('om.impact1') },
                { value: 'LIVE', label: t('c.channel') },
              ]}
              approveLabel=""
              runningBanner={
                <View
                  style={[
                    styles.liveBanner,
                    { backgroundColor: colors.successBg, borderColor: colors.success },
                  ]}
                >
                  <Ionicons name="flash" size={16} color={colors.success} />
                  <Text style={[styles.liveCount, { color: colors.success }]}>
                    {offerRedemptions}
                  </Text>
                  <Text style={[styles.liveLabel, { color: colors.text }]}>
                    {t('a1.running')} · {formatINR(offerRecovered)}
                  </Text>
                </View>
              }
            />
          </>
        )}

        {/* Completed Section */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.faint }]}>
            {t('act.done')}
          </Text>
        </View>

        {offerStatus === 'done' && (
          <ActionCard
            title={t('a1.title')}
            subtitle={t('a1.seen')}
            reasoning={t('a1.reason')}
            status="done"
            badgeIcon="checkmark-circle"
            tone="mint"
            evidence={[{ icon: 'people-outline', label: t('ev3') }]}
            impacts={[
              { value: '₹2,143', label: t('om.impact1') },
              { value: '41', label: 'Redemptions' },
            ]}
            approveLabel=""
            doneBannerText={t('a1.done')}
          />
        )}

        {reorderStatus === 'done' && (
          <ActionCard
            title={t('a2.title')}
            subtitle="Amul Distributor · WhatsApp ✓"
            reasoning={t('a2.reason')}
            status="done"
            badgeIcon="checkmark-circle"
            tone="mint"
            evidence={[{ icon: 'logo-whatsapp', label: 'Twilio WhatsApp' }]}
            impacts={[
              { value: '200', label: t('c.qty') },
              { value: '6:00 AM', label: t('c.delivery') },
            ]}
            approveLabel=""
            doneBannerText={t('a2.done')}
          />
        )}

        <ActionCard
          title={t('money.file')}
          subtitle={t('money.filesub')}
          reasoning="90-day UPI settlements verified for working-capital loan."
          status="done"
          badgeIcon="document-text"
          tone="mint"
          evidence={[{ icon: 'lock-closed', label: 'PII Masked' }]}
          impacts={[
            { value: '90d', label: 'UPI Ledger' },
            { value: '0', label: 'GST Errors' },
          ]}
          approveLabel=""
          doneBannerText={t('money.gendone')}
        />
      </ScrollView>

      {/* Offer Confirm Sheet */}
      <ConfirmSheet
        visible={activeSheet === 'offer'}
        title={t('confirm.title')}
        subtitle={t('confirm.sub')}
        icon="sparkles"
        confirmLabel={t('confirm.launch')}
        loading={offerLoading}
        whatsappMessage={t('cust.wa')}
        rows={[
          { label: t('a1.title'), value: '15% · Dairy' },
          { label: t('c.reach'), value: `214 ${t('hero.customers')}` },
          { label: t('c.window'), value: '4–7 PM' },
          { label: t('c.est'), value: '₹1,920', highlight: true },
          { label: t('c.channel'), value: 'Paytm + WhatsApp' },
        ]}
        onConfirm={handleApproveOffer}
        onClose={() => setActiveSheet(null)}
      />

      {/* Reorder Confirm Sheet */}
      <ConfirmSheet
        visible={activeSheet === 'reorder'}
        title={t('confirm.title')}
        subtitle={t('confirm.sub')}
        icon="logo-whatsapp"
        confirmLabel={t('confirm.send')}
        loading={confirmMutation.isPending}
        whatsappMessage={t('reorder.wa')}
        rows={[
          { label: t('a2.title'), value: '200 Milk + 120 Bread' },
          { label: t('c.supplier'), value: 'Amul Distributor Delhi' },
          { label: t('c.delivery'), value: '6:00 AM' },
          { label: t('c.channel'), value: 'Twilio WhatsApp', highlight: true },
        ]}
        onConfirm={handleApproveReorder}
        onClose={() => setActiveSheet(null)}
      />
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPad,
    paddingTop: 10,
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 19,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 12,
    marginTop: 2,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  refreshTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  insightBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginHorizontal: Spacing.screenPad,
    marginTop: 12,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  insightText: {
    flex: 1,
    fontFamily: FontFamily.uiSemi,
    fontSize: 12.5,
    lineHeight: 18,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPad,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 11,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  liveCount: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  liveLabel: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
  },
});
