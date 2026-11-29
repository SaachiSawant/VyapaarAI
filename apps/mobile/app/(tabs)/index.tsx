import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { useAppStore, useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { useAlertsQuery, useExceptionsQuery, useSettlementDetectiveQuery, useSummaryQuery } from '../../hooks/useApi';
import { apiService, PaymentExceptionDTO } from '../../services/api';
import { HeroCard } from '../../components/HeroCard';
import { PaisaExceptionsStrip } from '../../components/PaisaExceptionsStrip';
import { PaymentFeedRow } from '../../components/PaymentFeedRow';
import { OneMoveCard } from '../../components/OneMoveCard';
import { StockGlanceStrip } from '../../components/StockGlanceStrip';
import { InsightRail } from '../../components/InsightRail';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';

export default function TodayScreen() {
  const t = useT();
  const router = useRouter();
  const { colors } = useTheme();

  const payments = useAppStore((s) => s.payments);
  const offerStatus = useAppStore((s) => s.offerStatus);
  const setOfferStatus = useAppStore((s) => s.setOfferStatus);
  const triggerConfetti = useAppStore((s) => s.triggerConfetti);
  const showToast = useAppStore((s) => s.showToast);
  const pushPayment = useAppStore((s) => s.pushPayment);
  const backendLive = useAppStore((s) => s.backendLive);
  const lang = useAppStore((s) => s.lang);
  const queryClient = useQueryClient();

  const summaryQuery = useSummaryQuery();
  const alertsQuery = useAlertsQuery();
  const settlementsQuery = useSettlementDetectiveQuery();
  const exceptionsQuery = useExceptionsQuery();

  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const [selectedTicketExc, setSelectedTicketExc] = useState<PaymentExceptionDTO | null>(null);
  const [ticketSubmitting, setTicketSubmitting] = useState(false);

  const summary = summaryQuery.data?.data;
  const alerts = alertsQuery.data?.data ?? [];
  const detective = settlementsQuery.data?.data;
  const exceptionsData = exceptionsQuery.data?.data;

  const handleConfirmOffer = async () => {
    if (offerStatus !== 'pending') {
      setOfferModalOpen(false);
      return;
    }
    setConfirmLoading(true);
    const waRes = await apiService.executeOfferLaunch(t('cust.wa'));
    setConfirmLoading(false);
    setOfferModalOpen(false);
    setOfferStatus('running');
    triggerConfetti();
    showToast(
      waRes.live && !waRes.data.simulated
        ? '✓ Offer live & WhatsApp sent via Twilio!'
        : t('t.offerOn'),
      'ok'
    );
  };

  const handleSimPayment = async () => {
    if (backendLive) {
      const simRes = await apiService.simulateBackendPayment();
      const tx = simRes.data;
      if (tx) {
        pushPayment({
          id: `manual-${tx.id}-${Date.now()}`,
          name: tx.item_name,
          vpa: `${tx.customer_id.slice(0, 6)}•••@ptyes`,
          amount: Math.round(tx.amount),
          timestamp: 'just now',
          isNew: true,
        });
        return;
      }
    }
    const amt = 45 + Math.floor(Math.random() * 240);
    pushPayment({
      id: `manual-${Date.now()}`,
      name: 'Customer QR Pay',
      vpa: 'rahul.k•••21@okaxis',
      amount: amt,
      timestamp: 'just now',
      isNew: true,
    });
  };

  const handleImportPaytmCsv = async () => {
    if (importingCsv) return;
    setImportingCsv(true);
    const res = await apiService.importSamplePaytmCsv();
    setImportingCsv(false);
    queryClient.invalidateQueries({ queryKey: ['summary'] });
    queryClient.invalidateQueries({ queryKey: ['settlements'] });
    queryClient.invalidateQueries({ queryKey: ['exceptions'] });
    queryClient.invalidateQueries({ queryKey: ['intelligence'] });
    queryClient.invalidateQueries({ queryKey: ['credit'] });
    queryClient.invalidateQueries({ queryKey: ['audit'] });
    if (res.data.imported_count > 0) {
      pushPayment({
        id: `csv-${Date.now()}`,
        name: `Paytm CSV (${res.data.imported_count} txns)`,
        vpa: 'paytm.business@csv',
        amount: Math.round(res.data.total_amount),
        timestamp: 'imported',
        isNew: true,
      });
    }
    showToast(res.data.message, 'ok');
  };

  const handlePaytmWebhook = async () => {
    const amt = 145;
    const res = await apiService.triggerPaytmWebhook(amt);
    queryClient.invalidateQueries({ queryKey: ['summary'] });
    queryClient.invalidateQueries({ queryKey: ['settlements'] });
    queryClient.invalidateQueries({ queryKey: ['exceptions'] });
    queryClient.invalidateQueries({ queryKey: ['audit'] });
    pushPayment({
      id: `wh-${Date.now()}`,
      name: 'Paytm PG Webhook',
      vpa: `${res.data.order_id}@paytm`,
      amount: amt,
      timestamp: 'webhook',
      isNew: true,
    });
    showToast(
      lang === 'hi'
        ? `✓ Paytm PG वेबहुक ₹${amt} आया — T+1 सेटलमेंट में जुड़ा`
        : `✓ Paytm PG test webhook ₹${amt} received (in transit)`,
      'ok'
    );
  };

  const handleConfirmSupportTicket = async () => {
    if (!selectedTicketExc || ticketSubmitting) return;
    setTicketSubmitting(true);
    const res = await apiService.submitSupportTicket(
      selectedTicketExc.id,
      selectedTicketExc.ticket_draft || undefined
    );
    queryClient.invalidateQueries({ queryKey: ['exceptions'] });
    queryClient.invalidateQueries({ queryKey: ['audit'] });
    setTicketSubmitting(false);
    setSelectedTicketExc(null);
    triggerConfetti();
    showToast(
      lang === 'hi'
        ? `✓ Paytm सपोर्ट टिकट ${res.data.ticket_ref} भेजा गया`
        : `✓ Support ticket ${res.data.ticket_ref} submitted`,
      'ok'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={summaryQuery.isRefetching}
            onRefresh={() => {
              summaryQuery.refetch();
              alertsQuery.refetch();
              settlementsQuery.refetch();
              exceptionsQuery.refetch();
            }}
            tintColor={colors.accent}
          />
        }
      >
        <Animated.View entering={FadeInDown.duration(320)}>
          <HeroCard
            changePct={summary?.revenue_change_pct ?? 12}
            alertCount={alerts.length || 2}
          />
        </Animated.View>

        {/* Pain #1: Paisa & Exceptions Strip ("Where is my money?" + Support Deflection) */}
        <PaisaExceptionsStrip
          detective={detective}
          exceptions={exceptionsData?.items ?? []}
          deflectedCount={exceptionsData?.deflected_count ?? 0}
          onPressTicket={(exc) => setSelectedTicketExc(exc)}
        />

        {/* Live QR Payments */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.faint }]}>
            {t('feed.label')}
          </Text>
          <Pressable onPress={handleSimPayment} hitSlop={8}>
            <Text style={[styles.sectionAction, { color: colors.accent }]}>
              {t('feed.simBtn')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.feedList}>
          {summaryQuery.isLoading && payments.length === 0 ? (
            <>
              <Skeleton height={58} borderRadius={15} />
              <Skeleton height={58} borderRadius={15} />
            </>
          ) : (
            payments.slice(0, 3).map((p, idx) => (
              <PaymentFeedRow key={p.id} item={p} index={idx} />
            ))
          )}
        </View>

        {/* Paytm Real Ingestion Controls (CSV Statement + PG Test Webhook) */}
        <View style={styles.ingestRow}>
          <Pressable
            onPress={handleImportPaytmCsv}
            style={[styles.ingestBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="document-attach-outline" size={14} color={colors.accent} />
            <Text style={[styles.ingestTxt, { color: colors.text }]} numberOfLines={1}>
              {importingCsv
                ? 'Importing…'
                : lang === 'hi'
                ? 'Paytm CSV अपलोड'
                : 'Import Paytm CSV'}
            </Text>
          </Pressable>
          <Pressable
            onPress={handlePaytmWebhook}
            style={[styles.ingestBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="git-commit-outline" size={14} color={colors.success} />
            <Text style={[styles.ingestTxt, { color: colors.text }]} numberOfLines={1}>
              {lang === 'hi' ? 'Paytm टेस्ट वेबहुक' : 'Paytm PG Webhook'}
            </Text>
          </Pressable>
        </View>

        {/* Stock at a glance (merchant-first addition) */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.faint }]}>
            {t('stock.label')}
          </Text>
        </View>
        <StockGlanceStrip
          alerts={alerts}
          onPressAlert={() => router.push('/(tabs)/actions')}
        />

        {/* Today's Smartest Move */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.accent }]}>
            ⚡ {t('om.tag')}
          </Text>
        </View>
        <OneMoveCard onPressReview={() => setOfferModalOpen(true)} />

        {/* Insights rail */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.faint }]}>
            {t('insights')}
          </Text>
        </View>
        <InsightRail />

        {/* Subtle customer preview modal trigger */}
        <Button
          label={`${t('loop.open')} →`}
          variant="ghost"
          onPress={() => router.push('/modals/customer')}
          icon={<Ionicons name="phone-portrait-outline" size={17} color={colors.text} />}
          style={styles.customerBtn}
        />
      </ScrollView>

      <ConfirmSheet
        visible={offerModalOpen}
        title={t('confirm.title')}
        subtitle={t('confirm.sub')}
        icon="sparkles"
        confirmLabel={t('confirm.launch')}
        loading={confirmLoading}
        whatsappMessage={t('cust.wa')}
        rows={[
          { label: t('a1.title'), value: '15% · Dairy' },
          { label: t('c.reach'), value: `214 ${t('hero.customers')}` },
          { label: t('c.window'), value: '4–7 PM' },
          { label: t('c.est'), value: '₹1,920', highlight: true },
          { label: t('c.channel'), value: 'Paytm + WhatsApp' },
        ]}
        onConfirm={handleConfirmOffer}
        onClose={() => setOfferModalOpen(false)}
      />

      {/* Support Ticket HITL Confirm Sheet */}
      <ConfirmSheet
        visible={!!selectedTicketExc}
        title={t('confirm.title')}
        subtitle={t('confirm.sub')}
        icon="shield-checkmark"
        confirmLabel={lang === 'hi' ? 'हाँ — टिकट भेजें' : 'Yes — submit ticket'}
        loading={ticketSubmitting}
        whatsappMessage={selectedTicketExc?.ticket_draft || selectedTicketExc?.explanation_en}
        rows={[
          { label: 'TXNID', value: selectedTicketExc?.txnid || '' },
          { label: 'Amount', value: `₹${selectedTicketExc?.amount ?? 0}`, highlight: true },
          { label: 'Type', value: selectedTicketExc?.exception_type || '' },
          { label: t('c.channel'), value: 'Paytm Merchant Support' },
        ]}
        onConfirm={handleConfirmSupportTicket}
        onClose={() => setSelectedTicketExc(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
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
  sectionAction: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12,
  },
  feedList: {
    paddingHorizontal: Spacing.screenPad,
    gap: 8,
  },
  ingestRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.screenPad,
    marginTop: 10,
  },
  ingestBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  ingestTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  customerBtn: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 18,
  },
});
