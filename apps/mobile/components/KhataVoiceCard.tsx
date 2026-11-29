import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius, Spacing } from '../constants/Spacing';
import { formatINR, useAppStore } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { KhataEntryDTO } from '../services/api';
import { Card } from './ui/Card';
import { Chip } from './ui/Chip';

export interface LastParsedInfo {
  transcript: string;
  stt_provider: string;
  entry: KhataEntryDTO;
}

interface KhataVoiceCardProps {
  entries: KhataEntryDTO[];
  totalPending: number;
  parsing: boolean;
  lastParsed?: LastParsedInfo | null;
  onParseVoice: (audioUri: string) => Promise<void>;
  onParseText: (transcript: string) => Promise<void>;
  onPressRemind: (entry: KhataEntryDTO) => void;
  onPressSettle: (entry: KhataEntryDTO) => void;
}

export function KhataVoiceCard({
  entries,
  totalPending,
  parsing,
  lastParsed,
  onParseVoice,
  onParseText,
  onPressRemind,
  onPressSettle,
}: KhataVoiceCardProps) {
  const { colors } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const showToast = useAppStore((s) => s.showToast);

  const [input, setInput] = useState('');
  const [showAll, setShowAll] = useState(false);

  const { recording, toggleRecording: handleToggleMic } = useVoiceRecorder({
    onRecorded: onParseVoice,
    onPermissionDenied: () =>
      showToast(
        lang === 'hi' ? 'माइक अनुमति नहीं मिली — नीचे लिखकर जोड़ें' : 'Mic permission denied — type below instead',
        'warn'
      ),
    onError: () =>
      showToast(
        lang === 'hi' ? 'इस ब्राउज़र/फ़ोन पर माइक उपलब्ध नहीं — नीचे लिखें' : 'Mic unavailable here — type Hinglish phrase below',
        'warn'
      ),
  });

  const samplePhrase =
    lang === 'hi'
      ? 'रोहित को 450 रुपये उधार 2 किलो आटा और तेल'
      : 'Rohit ko 450 rupaye udhar 2kg atta aur oil';



  const handleSubmitText = async () => {
    const txt = input.trim();
    if (!txt || parsing) return;
    setInput('');
    await onParseText(txt);
  };

  const activeEntries = entries.filter((e) => e.status !== 'settled');
  const visibleEntries = showAll ? activeEntries : activeEntries.slice(0, 5);

  return (
    <Card style={styles.card}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            {lang === 'hi' ? 'आवाज़ उधार / खाता (Voice Khata)' : 'Voice Udhar & Khata'}
          </Text>
          <Text style={[styles.sub, { color: colors.faint }]}>
            {lang === 'hi'
              ? 'बोलें → Sarvam STT + AI खाता → WhatsApp रिमाइंडर मंज़ूरी'
              : 'Speak → STT + AI Khata parser → HITL WhatsApp reminder'}
          </Text>
        </View>
        <Chip variant="warn" label={`${formatINR(totalPending)}`} />
      </View>

      {/* Voice Mic + Text Input Row */}
      <View style={styles.inputRow}>
        <Pressable
          onPress={handleToggleMic}
          style={[
            styles.micBtn,
            {
              backgroundColor: recording ? colors.error : colors.accentSoft,
              borderColor: recording ? colors.error : colors.accent,
            },
          ]}
        >
          <Ionicons
            name={recording ? 'stop' : 'mic'}
            size={18}
            color={recording ? '#FFFFFF' : colors.accent}
          />
        </Pressable>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={
            recording
              ? lang === 'hi'
                ? 'सुन रहा हूँ… रोकने के लिए टैप करें'
                : 'Listening… tap stop'
              : lang === 'hi'
              ? 'जैसे: शर्मा जी को 300 उधार दूध ब्रेड'
              : 'e.g. Sharma ji 300 udhar milk bread'
          }
          placeholderTextColor={colors.faint}
          onSubmitEditing={handleSubmitText}
          style={[
            styles.textInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
        <Pressable
          onPress={handleSubmitText}
          disabled={parsing || !input.trim()}
          style={[
            styles.addBtn,
            {
              backgroundColor: colors.primary,
              opacity: parsing || !input.trim() ? 0.5 : 1,
            },
          ]}
        >
          <Ionicons name="sparkles" size={15} color="#FFFFFF" />
        </Pressable>
      </View>

      <Pressable
        onPress={() => onParseText(samplePhrase)}
        disabled={parsing}
        style={[styles.sampleChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Ionicons name="flash-outline" size={12} color={colors.accent} />
        <Text style={[styles.sampleTxt, { color: colors.sub }]} numberOfLines={1}>
          {parsing
            ? lang === 'hi'
              ? 'AI उधार एंट्री बना रहा है…'
              : 'Parsing into Khata…'
            : `Try: "${samplePhrase}"`}
        </Text>
      </Pressable>

      {/* Live Heard + Parsed Banner */}
      {lastParsed && (
        <View
          style={[
            styles.parsedBanner,
            { backgroundColor: colors.successBg, borderColor: colors.success },
          ]}
        >
          <Text style={[styles.parsedHeard, { color: colors.sub }]}>
            🎙 {lastParsed.stt_provider}: &ldquo;{lastParsed.transcript}&rdquo;
          </Text>
          <Text style={[styles.parsedRes, { color: colors.success }]}>
            ✓ {lastParsed.entry.customer_name} · {formatINR(lastParsed.entry.amount)} ·{' '}
            {lastParsed.entry.item_note || lastParsed.entry.direction}
          </Text>
        </View>
      )}

      {/* Khata Rows */}
      <View style={styles.list}>
        {visibleEntries.map((item) => (
          <View
            key={item.id}
            style={[styles.entryRow, { borderTopColor: colors.border }]}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.entryTop}>
                <Text style={[styles.custName, { color: colors.text }]}>{item.customer_name}</Text>
                <Text style={[styles.amtTxt, { color: colors.warning }]}>
                  {formatINR(item.amount)}
                </Text>
              </View>
              <Text style={[styles.noteTxt, { color: colors.faint }]} numberOfLines={1}>
                {item.item_note || 'Kirana items'} · {item.due_days}d · {item.customer_phone_masked}
              </Text>
            </View>
            <View style={styles.btnGroup}>
              <Pressable
                onPress={() => onPressRemind(item)}
                style={[styles.remindBtn, { backgroundColor: colors.accentSoft }]}
              >
                <Ionicons name="logo-whatsapp" size={13} color={colors.accent} />
                <Text style={[styles.remindTxt, { color: colors.accent }]}>
                  {item.status === 'reminded'
                    ? lang === 'hi'
                      ? 'भेजा ✓'
                      : 'Sent ✓'
                    : lang === 'hi'
                    ? 'याद दिलाएँ'
                    : 'Remind'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onPressSettle(item)}
                style={[styles.settleBtn, { backgroundColor: colors.successBg }]}
              >
                <Ionicons name="checkmark" size={14} color={colors.success} />
              </Pressable>
            </View>
          </View>
        ))}

        {activeEntries.length > 5 && (
          <Pressable
            onPress={() => setShowAll((v) => !v)}
            style={styles.showMoreBtn}
          >
            <Text style={[styles.showMoreTxt, { color: colors.accent }]}>
              {showAll
                ? lang === 'hi'
                  ? 'कम दिखाएँ'
                  : 'Show fewer'
                : lang === 'hi'
                ? `सभी ${activeEntries.length} देखें`
                : `Show all (${activeEntries.length})`}
            </Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenPad,
    marginTop: 14,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    fontFamily: FontFamily.uiMedium,
    fontSize: 12.5,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  sampleTxt: {
    flex: 1,
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
  },
  parsedBanner: {
    marginTop: 8,
    padding: 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 2,
  },
  parsedHeard: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
  },
  parsedRes: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 12,
  },
  showMoreBtn: {
    marginTop: 10,
    alignItems: 'center',
    paddingVertical: 4,
  },
  showMoreTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
  },
  list: {
    marginTop: 10,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  custName: {
    fontFamily: FontFamily.uiBold,
    fontSize: 13,
  },
  amtTxt: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  noteTxt: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 11,
    marginTop: 2,
  },
  btnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  remindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  remindTxt: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11,
  },
  settleBtn: {
    width: 28,
    height: 28,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
