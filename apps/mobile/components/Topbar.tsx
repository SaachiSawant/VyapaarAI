import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { Badge } from './ui/Badge';
import { ThemeToggle } from './ThemeToggle';

interface TopbarProps {
  onPressBell: () => void;
  onPressSettings: () => void;
}

export function Topbar({ onPressBell, onPressSettings }: TopbarProps) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const setPlayingBrief = useAppStore((s) => s.setPlayingBrief);
  const bellCount = useAppStore((s) => s.bellCount);
  const backendLive = useAppStore((s) => s.backendLive);

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 10) + 4,
          backgroundColor: colors.bg,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View style={styles.left}>
        <View style={[styles.avatar, { backgroundColor: colors.navy }]}>
          <Text style={styles.avatarText}>RK</Text>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: backendLive ? '#22C55E' : '#3898B8',
                borderColor: colors.bg,
              },
            ]}
          />
        </View>
        <View style={styles.idCol}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {t('top.greet')}
            </Text>
            <Ionicons name="checkmark-circle" size={14} color={colors.accent} />
          </View>
          <View style={styles.storeRow}>
            <Text style={[styles.store, { color: colors.sub }]} numberOfLines={1}>
              {t('top.store')}
            </Text>
            <View
              style={[
                styles.modePill,
                {
                  backgroundColor: backendLive ? colors.successBg : colors.accentSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: backendLive ? colors.success : colors.accent },
                ]}
              >
                {backendLive ? t('status.live') : t('status.demo')}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        <View
          style={[
            styles.langToggle,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => {
              setLang('hi');
              setPlayingBrief(false, -1);
            }}
            style={[
              styles.langBtn,
              lang === 'hi' && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              style={[
                styles.langLabel,
                { color: lang === 'hi' ? '#FFFFFF' : colors.faint },
              ]}
            >
              अ
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setLang('en');
              setPlayingBrief(false, -1);
            }}
            style={[
              styles.langBtn,
              lang === 'en' && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              style={[
                styles.langLabel,
                { color: lang === 'en' ? '#FFFFFF' : colors.faint },
              ]}
            >
              EN
            </Text>
          </Pressable>
        </View>

        <ThemeToggle />

        <Pressable
          onPress={onPressBell}
          accessibilityLabel="Urgent alerts"
          style={[
            styles.iconBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="notifications-outline" size={18} color={colors.text} />
          {bellCount > 0 && (
            <View style={styles.badgePos}>
              <Badge count={bellCount} tone="error" />
            </View>
          )}
        </Pressable>

        <Pressable
          onPress={onPressSettings}
          accessibilityLabel="Settings"
          style={[
            styles.iconBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="settings-outline" size={18} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.screenPad,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.uiExtra,
    fontSize: 14,
  },
  statusDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  idCol: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 14.5,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  store: {
    fontFamily: FontFamily.uiSemi,
    fontSize: 11,
    flexShrink: 1,
  },
  modePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: Radius.pill,
  },
  modeText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 9,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langToggle: {
    flexDirection: 'row',
    borderRadius: Radius.pill,
    borderWidth: 1,
    padding: 2,
  },
  langBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  langLabel: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgePos: {
    position: 'absolute',
    top: -5,
    right: -5,
  },
});
