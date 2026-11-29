import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { Shadows } from '../constants/Shadows';
import { useAppStore } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { useStoreIntelligenceQuery } from '../hooks/useApi';

interface InsightItem {
  id: string;
  title: string;
  body: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: 'warning' | 'violet' | 'success' | 'accent';
}

export function InsightRail() {
  const { colors, isDark } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const intelQuery = useStoreIntelligenceQuery();
  const liveInsights = intelQuery.data?.data?.insights ?? [];

  const iconFor = (tone: string): keyof typeof Ionicons.glyphMap => {
    switch (tone) {
      case 'warning':
        return 'alert-circle';
      case 'violet':
        return 'shield-checkmark';
      case 'success':
        return 'trending-up';
      default:
        return 'analytics';
    }
  };

  const items: InsightItem[] = liveInsights.map((ins) => ({
    id: ins.id,
    title: lang === 'hi' ? ins.title_hi : ins.title_en,
    body: lang === 'hi' ? ins.body_hi : ins.body_en,
    sub: ins.source_tag,
    icon: iconFor(ins.tone),
    tone: (ins.tone as InsightItem['tone']) || 'accent',
  }));

  const toneColor = (tone: InsightItem['tone']) => {
    switch (tone) {
      case 'warning':
        return colors.warning;
      case 'violet':
        return colors.violet;
      case 'success':
        return colors.success;
      default:
        return colors.accent;
    }
  };

  return (
    <FlatList
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => {
        const c = toneColor(item.tone);
        return (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
              Shadows.card(isDark),
            ]}
          >
            <View style={styles.head}>
              <Ionicons name={item.icon} size={14} color={c} />
              <Text style={[styles.headText, { color: c }]} numberOfLines={1}>
                {item.title}
              </Text>
            </View>
            <Text style={[styles.body, { color: colors.text }]} numberOfLines={2}>
              {item.body}
            </Text>
            <Text style={[styles.sub, { color: colors.faint }]} numberOfLines={1}>
              {item.sub}
            </Text>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: Spacing.screenPad,
    gap: 10,
    paddingBottom: 6,
  },
  card: {
    width: 204,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  body: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13.5,
    lineHeight: 18,
    marginTop: 8,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    marginTop: 5,
  },
});
