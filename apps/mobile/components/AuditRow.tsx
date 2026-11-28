import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { FontFamily } from '../constants/Typography';
import { Radius } from '../constants/Spacing';
import { useTheme } from '../hooks/useTheme';
import { AuditLogDTO } from '../services/api';

const ACTION_TITLES: Record<string, string> = {
  launch_offer: 'Offer sent · Happy-Hour Dairy',
  draft_reorder: 'WhatsApp reorder · Supplier',
  generate_credit_file: 'Credit PDF built',
  whatsapp_send: 'WhatsApp message sent',
  pii_mask: 'Customer privacy mask applied',
};

export function AuditRow({
  item,
  index,
  isLast,
}: {
  item: AuditLogDTO;
  index: number;
  isLast: boolean;
}) {
  const { colors } = useTheme();

  let timeStr = 'Today';
  try {
    const d = new Date(item.timestamp);
    if (!isNaN(d.getTime())) {
      timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }
  } catch {
    // keep default
  }

  const isDone = item.status === 'done' || item.status === 'success';
  const title = ACTION_TITLES[item.action_type] || item.action_type;

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 55)}
      style={[
        styles.row,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[styles.time, { color: colors.faint }]}>{timeStr}</Text>

      <View style={styles.main}>
        <View style={styles.topLine}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
          <View
            style={[
              styles.pill,
              { backgroundColor: isDone ? colors.successBg : colors.warningBg },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                { color: isDone ? colors.success : colors.warning },
              ]}
            >
              {isDone ? '✓ done' : '… pending'}
            </Text>
          </View>
        </View>
        <Text style={[styles.detail, { color: colors.faint }]} numberOfLines={2}>
          {item.masked_id ? `${item.masked_id} · ` : ''}
          {item.details || ''}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    alignItems: 'flex-start',
  },
  time: {
    fontFamily: FontFamily.uiBold,
    fontSize: 10.5,
    width: 54,
    paddingTop: 2,
    fontVariant: ['tabular-nums'],
  },
  main: {
    flex: 1,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  title: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13.5,
    flexShrink: 1,
  },
  pill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: Radius.pill,
  },
  pillText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 9.5,
    textTransform: 'uppercase',
  },
  detail: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 4,
  },
});
