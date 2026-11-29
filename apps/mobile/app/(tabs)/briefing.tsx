import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../constants/Typography';
import { Radius, Spacing } from '../../constants/Spacing';
import { Shadows } from '../../constants/Shadows';
import { useAppStore, useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { useDigestQuery } from '../../hooks/useApi';
import { BRIEF_LINES, useVoice } from '../../hooks/useVoice';
import { WaveVisualizer } from '../../components/WaveVisualizer';
import { TranscriptCard } from '../../components/TranscriptCard';
import { ChatSheet } from '../../components/ChatSheet';
import { Button } from '../../components/ui/Button';

export default function BriefingScreen() {
  const t = useT();
  const { colors, isDark } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const spokenIdx = useAppStore((s) => s.spokenSentenceIdx);
  const backendLive = useAppStore((s) => s.backendLive);

  const digestQuery = useDigestQuery();
  const { isPlaying, togglePlay, stop } = useVoice();
  const [chatOpen, setChatOpen] = useState(false);

  const remoteDigest = digestQuery.data?.data;
  const lines = (() => {
    if (digestQuery.data?.live && remoteDigest) {
      const raw =
        lang === 'hi'
          ? remoteDigest.hindi_transcript
          : remoteDigest.english_transcript;
      const split = raw
        .split(/(?<=[।.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (split.length > 0) return split;
    }
    return BRIEF_LINES[lang];
  })();

  const ttsProvider = remoteDigest?.tts_provider;
  const ttsLabel =
    backendLive && ttsProvider === 'elevenlabs'
      ? t('brief.tts.elevenlabs')
      : backendLive && ttsProvider === 'sarvam'
      ? t('brief.tts.sarvam')
      : t('brief.tts.device');

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={[
            styles.playerCard,
            {
              backgroundColor: colors.heroBgStart,
              borderColor: colors.heroBorder,
            },
            Shadows.hero(isDark),
          ]}
        >
          <View style={styles.timeRow}>
            <Ionicons name="mic" size={14} color="rgba(199,220,240,0.75)" />
            <Text style={styles.timeText}>{t('brief.title')} · 07:30 AM</Text>
          </View>

          <View style={styles.playRow}>
            <Pressable
              onPress={() => togglePlay(lines, ttsProvider)}
              accessibilityLabel={isPlaying ? 'Pause briefing' : 'Play briefing'}
              style={[styles.playBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={25}
                color="#FFFFFF"
                style={!isPlaying ? { marginLeft: 3 } : undefined}
              />
            </Pressable>

            <WaveVisualizer playing={isPlaying} />
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaText}>{t('brief.sub')}</Text>
            <View style={styles.ttsBadge}>
              <Ionicons name="lock-closed" size={12} color={colors.successLift} />
              <Text style={[styles.ttsText, { color: colors.successLift }]}>
                {ttsLabel}
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Language Pills */}
        <View style={styles.pillsRow}>
          <Pressable
            onPress={() => {
              stop();
              setLang('hi');
            }}
            style={[
              styles.pill,
              {
                backgroundColor: lang === 'hi' ? colors.accentSoft : colors.card,
                borderColor: lang === 'hi' ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                { color: lang === 'hi' ? colors.accent : colors.sub },
              ]}
            >
              हिंदी
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              stop();
              setLang('en');
            }}
            style={[
              styles.pill,
              {
                backgroundColor: lang === 'en' ? colors.accentSoft : colors.card,
                borderColor: lang === 'en' ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                { color: lang === 'en' ? colors.accent : colors.sub },
              ]}
            >
              English
            </Text>
          </Pressable>

          <View
            style={[
              styles.pill,
              { backgroundColor: colors.card, borderColor: colors.border, opacity: 0.72 },
            ]}
          >
            <Text style={[styles.pillText, { color: colors.faint }]}>
              {lang === 'hi' ? 'हिंदी लाइव · क्षेत्रीय भाषाएँ आगे (मराठी, தமிழ், తెలుగు)' : 'Hindi live · Regional next (MR, TA, TE)'}
            </Text>
          </View>
        </View>

        <TranscriptCard lines={lines} activeIdx={spokenIdx} isPlaying={isPlaying} />

        <Button
          label={t('brief.ask')}
          onPress={() => setChatOpen(true)}
          icon={<Ionicons name="chatbubbles" size={18} color="#FFFFFF" />}
          style={styles.askBtn}
        />
        <Text style={[styles.askSub, { color: colors.faint }]}>{t('brief.ask.sub')}</Text>
      </ScrollView>

      <ChatSheet visible={chatOpen} onClose={() => setChatOpen(false)} />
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
  playerCard: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 8,
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  timeText: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: 'rgba(199, 220, 240, 0.72)',
  },
  playRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 18,
  },
  playBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    flexWrap: 'wrap',
    gap: 8,
  },
  metaText: {
    fontFamily: FontFamily.uiSemi,
    fontSize: 12,
    color: 'rgba(214, 230, 246, 0.75)',
  },
  ttsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ttsText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  pillText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12,
  },
  askBtn: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 18,
  },
  askSub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 7,
  },
});
