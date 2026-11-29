import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { formatINR, useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { PaymentExceptionDTO, SettlementDetectiveDTO } from '../services/api';
import { Card } from './ui/Card';
import { Chip } from './ui/Chip';

interface PaisaExceptionsStripProps {
  detective?: SettlementDetectiveDTO;
  exceptions: PaymentExceptionDTO[];
  deflectedCount: number;
  onPressTicket: (exc: PaymentExceptionDTO) => void;
}

export function PaisaExceptionsStrip({
  detective,
  exceptions,
  deflectedCount,
  onPressTicket,
}: PaisaExceptionsStripProps) {
  const t = useT();
  const { colors } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const labelForType = (type: string) => {
    switch (type) {
      case 'failed_upi':
        return lang === 'hi' ? 'फेल UPI' : 'Failed UPI';
      case 'pending_upi':
        return lang === 'hi' ? 'पेंडिंग UPI' : 'Pending UPI';
      case 'refund':
        return lang === 'hi' ? 'ऑटो रिफंड' : 'Auto Refund';
      case 'dispute':
        return lang === 'hi' ? 'विवाद होल्ड' : 'Dispute Hold';
      default:
        return type;
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{t('paisa.title')}</Text>
          <Text style={[styles.sub, { color: colors.faint }]}>
            {detective
              ? `Bank XX${detective.bank_account_last4} · ${detective.latest_utr || 'UTR pending'}`
              : 'Paytm Settlement Detective'}
          </Text>
        </View>
        {deflectedCount > 0 && (
          <Chip variant="up" label={`${deflectedCount} ${t('paisa.callsSaved')}`} />
        )}
      </View>

      {detective && (
        <View style={styles.grid}>
          <View style={[styles.cell, { backgroundColor: colors.successBg }]}>
            <Text style={[styles.cellLbl, { color: colors.success }]}>{t('settle.settled')}</Text>
            <Text style={[styles.cellVal, { color: colors.text }]}>
              {formatINR(detective.settled_total)}
            </Text>
          </View>
          <View style={[styles.cell, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.cellLbl, { color: colors.accent }]}>{t('settle.transit')}</Text>
            <Text style={[styles.cellVal, { color: colors.text }]}>
              {formatINR(detective.in_transit_total)}
            </Text>
          </View>
          <View style={[styles.cell, { backgroundColor: colors.warningBg }]}>
            <Text style={[styles.cellLbl, { color: colors.warning }]}>{t('settle.hold')}</Text>
            <Text style={[styles.cellVal, { color: colors.text }]}>
              {formatINR(detective.on_hold_total)}
            </Text>
          </View>
        </View>
      )}

      {/* Real Captured Exceptions (Failed / Pending / Refund / Dispute) */}
      <View style={styles.excList}>
        {exceptions.slice(0, 4).map((exc) => {
          const isTicketReady = exc.status === 'ticket_drafted';
          const isSubmitted = exc.status === 'ticket_submitted';
          const isExpanded = expandedId === exc.id;

          return (
            <View key={exc.id} style={[styles.excRow, { borderTopColor: colors.border }]}>
              <Pressable
                onPress={() => setExpandedId(isExpanded ? null : exc.id)}
                style={styles.excTop}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.excTitleLine}>
                    <Text style={[styles.excType, { color: colors.text }]}>
                      {labelForType(exc.exception_type)} · {formatINR(exc.amount)}
                    </Text>
                    <Text style={[styles.txnTag, { color: colors.faint }]}>{exc.txnid}</Text>
                  </View>
                  <Text
                    style={[styles.excReason, { color: colors.sub }]}
                    numberOfLines={isExpanded ? 4 : 1}
                  >
                    {lang === 'hi' ? exc.explanation_hi : exc.explanation_en}
                  </Text>
                </View>

                {isTicketReady ? (
                  <Pressable
                    onPress={() => onPressTicket(exc)}
                    style={[styles.ticketBtn, { backgroundColor: colors.warningBg, borderColor: colors.warning }]}
                  >
                    <Ionicons name="flash" size={12} color={colors.warning} />
                    <Text style={[styles.ticketTxt, { color: colors.warning }]}>
                      {t('paisa.ticketReady')}
                    </Text>
                  </Pressable>
                ) : isSubmitted ? (
                  <View style={[styles.pillTag, { backgroundColor: colors.successBg }]}>
                    <Text style={[styles.pillTxt, { color: colors.success }]}>
                      {exc.ticket_ref || t('paisa.ticketSent')}
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.pillTag, { backgroundColor: colors.accentSoft }]}>
                    <Text style={[styles.pillTxt, { color: colors.accent }]}>
                      {lang === 'hi' ? 'कॉल बची ✓' : 'Explained ✓'}
                    </Text>
                  </View>
                )}
              </Pressable>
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
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 10,
  },
  cell: {
    flex: 1,
    padding: 8,
    borderRadius: Radius.sm,
  },
  cellLbl: {
    fontFamily: FontFamily.uiBold,
    fontSize: 9.5,
  },
  cellVal: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 13.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  excList: {
    marginTop: 10,
  },
  excRow: {
    paddingTop: 9,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  excTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  excTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  excType: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
  },
  txnTag: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
  },
  excReason: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
  ticketBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  ticketTxt: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
  },
  pillTag: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  pillTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 10.5,
  },
});
