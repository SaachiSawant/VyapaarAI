import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { InventoryAlertDTO } from '../services/api';
import { Card } from './ui/Card';

interface StockGlanceStripProps {
  alerts: InventoryAlertDTO[];
  onPressAlert?: () => void;
}

export function StockGlanceStrip({ alerts, onPressAlert }: StockGlanceStripProps) {
  const t = useT();
  const { colors } = useTheme();

  const expiryItem = alerts.find((a) => a.alert_type === 'near_expiry');
  const lowItem = alerts.find((a) => a.alert_type === 'low_stock' || a.alert_type === 'out_of_stock');

  return (
    <Card style={styles.wrap} padded={false}>
      <View style={[styles.demoStrip, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Ionicons name="receipt-outline" size={12} color={colors.faint} />
        <Text style={[styles.demoTag, { color: colors.faint }]}>{t('stock.demoTag')}</Text>
      </View>
      <Pressable onPress={onPressAlert} style={styles.row}>
        <View style={[styles.col, { borderRightColor: colors.border, borderRightWidth: 1 }]}>
          <View style={styles.top}>
            <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
            <Text style={[styles.badge, { color: colors.error }]}>{t('stock.exp')}</Text>
          </View>
          <Text style={[styles.item, { color: colors.text }]} numberOfLines={1}>
            {expiryItem ? expiryItem.name : 'Amul Milk 500ml'}
          </Text>
          <Text style={[styles.qty, { color: colors.faint }]}>
            {expiryItem ? `${expiryItem.current_stock} packs · 6 PM` : '48 packs · 6 PM'}
          </Text>
        </View>

        <View style={[styles.col, { borderRightColor: colors.border, borderRightWidth: 1 }]}>
          <View style={styles.top}>
            <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
            <Text style={[styles.badge, { color: colors.warning }]}>{t('stock.low')}</Text>
          </View>
          <Text style={[styles.item, { color: colors.text }]} numberOfLines={1}>
            {lowItem ? lowItem.name : 'Britannia Bread'}
          </Text>
          <Text style={[styles.qty, { color: colors.faint }]}>
            {lowItem ? `${lowItem.current_stock} left` : '6 left'}
          </Text>
        </View>

        <View style={styles.col}>
          <View style={styles.top}>
            <Ionicons name="checkmark-circle" size={12} color={colors.success} />
            <Text style={[styles.badge, { color: colors.success }]}>{t('stock.ok')}</Text>
          </View>
          <Text style={[styles.item, { color: colors.text }]} numberOfLines={1}>
            10 SKUs
          </Text>
          <Text style={[styles.qty, { color: colors.faint }]}>Parle, Maggi…</Text>
        </View>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: Spacing.screenPad,
  },
  demoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  demoTag: {
    fontFamily: FontFamily.uiSemi,
    fontSize: 10.5,
  },
  row: {
    flexDirection: 'row',
  },
  col: {
    flex: 1,
    paddingHorizontal: 11,
    paddingVertical: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  badge: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 9.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  item: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12.5,
    marginTop: 5,
  },
  qty: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
    marginTop: 2,
  },
});
