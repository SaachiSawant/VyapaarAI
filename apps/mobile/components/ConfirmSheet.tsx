import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Button } from './ui/Button';

export interface ConfirmDetailRow {
  label: string;
  value: string;
  highlight?: boolean;
}

interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  rows: ConfirmDetailRow[];
  whatsappMessage?: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({
  visible,
  title,
  subtitle,
  icon,
  rows,
  whatsappMessage,
  confirmLabel,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  const t = useT();
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          entering={FadeIn.duration(200)}
          style={[styles.veil, { backgroundColor: colors.veil }]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          entering={SlideInDown.springify().damping(18).stiffness(220)}
          style={[
            styles.sheet,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.titleRow}>
              <Ionicons name={icon} size={22} color={colors.accent} />
              <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
              <Pressable onPress={onClose} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.sub} />
              </Pressable>
            </View>

            <Text style={[styles.sub, { color: colors.sub }]}>{subtitle}</Text>

            <View
              style={[
                styles.box,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {rows.map((r, i) => (
                <View key={i} style={styles.row}>
                  <Text style={[styles.rowLbl, { color: colors.sub }]}>{r.label}</Text>
                  <Text
                    style={[
                      styles.rowVal,
                      { color: r.highlight ? colors.success : colors.text },
                    ]}
                  >
                    {r.value}
                  </Text>
                </View>
              ))}
            </View>

            {whatsappMessage && (
              <View style={[styles.waCard, { backgroundColor: colors.whatsappBg }]}>
                <View style={styles.waHead}>
                  <Ionicons name="logo-whatsapp" size={14} color="#9EE8DD" />
                  <Text style={styles.waLabel}>WhatsApp · Draft Preview</Text>
                </View>
                <View style={[styles.waBubble, { backgroundColor: colors.whatsappBubble }]}>
                  <Text style={[styles.waText, { color: colors.whatsappText }]}>
                    {whatsappMessage}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.actions}>
              <Button
                label={t('cancel')}
                variant="ghost"
                onPress={onClose}
                style={{ flex: 1 }}
              />
              <Button
                label={confirmLabel}
                onPress={onConfirm}
                loading={loading}
                style={{ flex: 1.5 }}
                icon={<Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />}
              />
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  veil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    maxHeight: '88%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 18,
    flex: 1,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  box: {
    marginTop: 14,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLbl: {
    fontFamily: FontFamily.uiSemi,
    fontSize: 12.5,
  },
  rowVal: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 12.5,
    textAlign: 'right',
    flexShrink: 1,
  },
  waCard: {
    marginTop: 14,
    borderRadius: Radius.md,
    padding: 13,
  },
  waHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  waLabel: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#9EE8DD',
  },
  waBubble: {
    borderRadius: 12,
    borderTopLeftRadius: 3,
    padding: 11,
  },
  waText: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
});
