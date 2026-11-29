import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius } from '../constants/Spacing';
import { useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { apiService } from '../services/api';
import { Button } from './ui/Button';
import { Switch } from './ui/Switch';

interface SettingsSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function SettingsSheet({ visible, onClose }: SettingsSheetProps) {
  const t = useT();
  const { colors, isDark, toggleTheme } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const simEnabled = useAppStore((s) => s.simEnabled);
  const toggleSim = useAppStore((s) => s.toggleSim);
  const backendUrl = useAppStore((s) => s.backendUrl);
  const setBackendUrl = useAppStore((s) => s.setBackendUrl);
  const backendLive = useAppStore((s) => s.backendLive);
  const resetDemo = useAppStore((s) => s.resetDemo);
  const showToast = useAppStore((s) => s.showToast);

  const [urlInput, setUrlInput] = useState(backendUrl);
  const [testing, setTesting] = useState(false);

  const handleTestBackend = async () => {
    setTesting(true);
    setBackendUrl(urlInput.trim());
    const ok = await apiService.probeHealth();
    setTesting(false);
    showToast(
      ok ? '✓ Connected to FastAPI backend!' : t('err.friendly'),
      ok ? 'ok' : 'warn'
    );
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          entering={FadeIn.duration(180)}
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

          <View style={styles.header}>
            <Ionicons name="settings-outline" size={20} color={colors.accent} />
            <Text style={[styles.title, { color: colors.text }]}>{t('settings.title')}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.sub} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
            {/* Language */}
            <View style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{t('settings.lang')}</Text>
                <Text style={[styles.rowSub, { color: colors.faint }]}>{t('settings.langsub')}</Text>
              </View>
              <View style={[styles.seg, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Pressable
                  onPress={() => setLang('hi')}
                  style={[styles.segBtn, lang === 'hi' && { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.segTxt, { color: lang === 'hi' ? '#FFF' : colors.faint }]}>
                    हिंदी
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setLang('en')}
                  style={[styles.segBtn, lang === 'en' && { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.segTxt, { color: lang === 'en' ? '#FFF' : colors.faint }]}>
                    EN
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Dark Mode */}
            <View style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{t('settings.theme')}</Text>
                <Text style={[styles.rowSub, { color: colors.faint }]}>{t('settings.themesub')}</Text>
              </View>
              <Switch value={isDark} onToggle={toggleTheme} />
            </View>

            {/* Simulated Live Payments */}
            <View style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{t('settings.sim')}</Text>
                <Text style={[styles.rowSub, { color: colors.faint }]}>{t('settings.simsub')}</Text>
              </View>
              <Switch value={simEnabled} onToggle={toggleSim} />
            </View>

            {/* Backend URL */}
            <View style={[styles.urlBlock, { borderBottomColor: colors.border }]}>
              <View style={styles.urlHead}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  {t('settings.backend')}
                </Text>
                <Text
                  style={[
                    styles.statusTag,
                    { color: backendLive ? colors.success : colors.warning },
                  ]}
                >
                  {backendLive ? '● Online' : '● Offline fallback'}
                </Text>
              </View>
              <View style={styles.urlRow}>
                <TextInput
                  value={urlInput}
                  onChangeText={setUrlInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.urlInput,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
                <Button
                  label="Test"
                  compact
                  loading={testing}
                  onPress={handleTestBackend}
                />
              </View>
            </View>

            {/* Reset Demo */}
            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{t('settings.reset')}</Text>
                <Text style={[styles.rowSub, { color: colors.faint }]}>{t('settings.resetsub')}</Text>
              </View>
              <Button
                label="Reset"
                variant="ghost"
                compact
                onPress={() => {
                  resetDemo();
                  onClose();
                  showToast(t('t.reset'), 'ok');
                }}
                icon={<Ionicons name="refresh" size={14} color={colors.text} />}
              />
            </View>

            <View
              style={[
                styles.aboutCard,
                { backgroundColor: colors.accentSoft, borderColor: colors.accent },
              ]}
            >
              <Text style={[styles.aboutHead, { color: colors.accent }]}>
                Vyapaar AI · Paytm Merchant Copilot
              </Text>
              <Text style={[styles.aboutBody, { color: colors.sub }]}>
                Paytm&apos;s AI Soundbox gives insights; Vyapaar closes the loop. Built with Expo, FastAPI, LangGraph HITL, Gemini, Twilio &amp; Sarvam.
              </Text>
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
    maxHeight: '85%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 18,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontFamily: FontFamily.uiBold,
    fontSize: 14,
  },
  rowSub: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11.5,
    marginTop: 2,
  },
  seg: {
    flexDirection: 'row',
    borderRadius: Radius.pill,
    borderWidth: 1,
    padding: 3,
  },
  segBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  segTxt: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11.5,
  },
  urlBlock: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  urlHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusTag: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11,
  },
  urlRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  urlInput: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.mono,
    fontSize: 12,
  },
  aboutCard: {
    marginTop: 10,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  aboutHead: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 11.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  aboutBody: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 6,
  },
});
