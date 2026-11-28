import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { useAuditQuery } from '../../hooks/useApi';
import { PIIMaskDemo } from '../../components/PIIMaskDemo';
import { AuditRow } from '../../components/AuditRow';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { Skeleton } from '../../components/ui/Skeleton';

export default function TrustScreen() {
  const t = useT();
  const { colors } = useTheme();
  const auditQuery = useAuditQuery();
  const logs = auditQuery.data?.data ?? [];

  const guardrails = [
    t('trust.g1'),
    t('trust.g2'),
    t('trust.g3'),
    t('trust.g4'),
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={auditQuery.isRefetching}
            onRefresh={() => {
              auditQuery.refetch();
            }}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>{t('trust.title')}</Text>
          <Text style={[styles.sub, { color: colors.sub }]}>{t('trust.sub')}</Text>
        </View>

        <PIIMaskDemo />

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.faint }]}>
            {t('trust.log')}
          </Text>
          <Chip variant="cyan" label={t('trust.auto')} />
        </View>

        <Card style={styles.logCard} padded={false}>
          {auditQuery.isLoading ? (
            <View style={{ padding: 14, gap: 10 }}>
              <Skeleton height={44} />
              <Skeleton height={44} />
              <Skeleton height={44} />
            </View>
          ) : (
            logs.slice(0, 8).map((item, idx) => (
              <AuditRow
                key={item.id}
                item={item}
                index={idx}
                isLast={idx === Math.min(logs.length, 8) - 1}
              />
            ))
          )}
        </Card>

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.faint }]}>
            Safety Guarantees
          </Text>
        </View>

        <View style={styles.chipsWrap}>
          {guardrails.map((label, idx) => (
            <Animated.View
              key={label}
              entering={FadeInDown.delay(idx * 90).springify()}
              style={[
                styles.gChip,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="shield-checkmark" size={14} color={colors.success} />
              <Text style={[styles.gChipText, { color: colors.sub }]}>{label}</Text>
            </Animated.View>
          ))}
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
  header: {
    paddingHorizontal: Spacing.screenPad,
    paddingTop: 10,
    marginBottom: 6,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 19,
  },
  sub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPad,
    marginTop: 20,
    marginBottom: 10,
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  logCard: {
    marginHorizontal: Spacing.screenPad,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: Spacing.screenPad,
  },
  gChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  gChipText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12,
  },
});
