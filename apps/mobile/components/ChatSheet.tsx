import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../constants/Typography';
import { Radius } from '../constants/Spacing';
import { formatINR, useAppStore, useT } from '../hooks/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { apiService } from '../services/api';

function TypingDots() {
  const { colors } = useTheme();
  const Dot = ({ delay }: { delay: number }) => {
    const y = useSharedValue(0);
    useEffect(() => {
      y.value = withDelay(
        delay,
        withRepeat(
          withSequence(withTiming(-4, { duration: 280 }), withTiming(0, { duration: 280 })),
          -1,
          true
        )
      );
    }, [delay, y]);
    const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
    return <Animated.View style={[styles.dot, { backgroundColor: colors.faint }, style]} />;
  };

  return (
    <View style={styles.typingRow}>
      <Dot delay={0} />
      <Dot delay={120} />
      <Dot delay={240} />
    </View>
  );
}

interface ChatSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function ChatSheet({ visible, onClose }: ChatSheetProps) {
  const t = useT();
  const { colors } = useTheme();
  const lang = useAppStore((s) => s.lang);
  const revenue = useAppStore((s) => s.revenue);
  const customers = useAppStore((s) => s.customers);
  const offerRedemptions = useAppStore((s) => s.offerRedemptions);
  const creditScore = useAppStore((s) => s.creditScore);
  const chatMessages = useAppStore((s) => s.chatMessages);
  const addChatMessage = useAppStore((s) => s.addChatMessage);

  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (visible && chatMessages.length === 0) {
      addChatMessage({
        id: 'hello',
        role: 'ai',
        text: t('chat.hello'),
      });
    }
  }, [visible, chatMessages.length, addChatMessage, t]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q) return;
    setInput('');
    addChatMessage({ id: `me-${Date.now()}`, role: 'me', text: q });
    setTyping(true);

    setTimeout(async () => {
      let answer = '';
      let sourceTitle: string | undefined;

      // Try backend TF-IDF RAG for Paytm policy / GST / loan questions
      if (/gst|loan|कर्ज|लोन|policy|settlement|mdr|privacy|working/i.test(q)) {
        const rag = await apiService.askCopilotRag(q);
        if (rag.live && rag.data.answer) {
          answer = rag.data.answer;
          sourceTitle = rag.data.source_title;
        }
      }

      if (!answer) {
        if (/offer|छूट|discount|milk|दूध|dairy/i.test(q)) {
          answer = t('a1.reason');
        } else if (/loan|कर्ज|लोन|credit|emi/i.test(q)) {
          answer =
            lang === 'hi'
              ? `आपका लोन स्कोर ${creditScore}/100 है। PDF फ़ाइल बनते ही स्कोर 82 और लिमिट ₹4.5 लाख हो जाएगी।`
              : `Your credit readiness is ${creditScore}/100. Building the lender PDF boosts your score to 82 and limit to ₹4.5L.`;
        } else if (/gst|जीएसटी/i.test(q)) {
          answer =
            lang === 'hi'
              ? 'GST रिटर्न समय पर फ़ाइल हुए हैं, 0 विसंगति। आप "पैसा" टैब से बैंक फ़ाइल डाउनलोड कर सकते हैं।'
              : 'GST returns are filed on time with 0 discrepancies. Build your lender PDF from the Money tab.';
        } else if (/sale|बिक्री|revenue|कमाई|आज|today/i.test(q)) {
          answer =
            lang === 'hi'
              ? `आज अब तक ${formatINR(revenue)} कमाई हुई है और ${customers + offerRedemptions} ग्राहक आए हैं (+12%)।`
              : `Today so far: ${formatINR(revenue)} from ${customers + offerRedemptions} customers (+12% vs last Friday).`;
        } else {
          answer =
            lang === 'hi'
              ? `आज का सार: कमाई ${formatINR(revenue)} (+12%), 48 दूध पैकेट शाम 6 बजे एक्सपायर होंगे और आपकी लोन फ़ाइल तैयार है।`
              : `Today in short: revenue is ${formatINR(revenue)} (+12%), 48 milk packs expire at 6 PM, and your lender file is ready.`;
        }
      }

      setTyping(false);
      addChatMessage({
        id: `ai-${Date.now()}`,
        role: 'ai',
        text: answer,
        sourceTitle,
      });
    }, 650);
  };

  const quickChips =
    lang === 'hi'
      ? ['आज की बिक्री?', 'लोन कितना मिलेगा?', 'GST नियम?', 'यह ऑफर क्यों?']
      : ["Today's sales?", 'How much loan?', 'GST rules?', 'Why this offer?'];

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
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
            <Ionicons name="sparkles" size={20} color={colors.accent} />
            <Text style={[styles.title, { color: colors.text }]}>{t('brief.ask')}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.sub} />
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
            style={styles.log}
            contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
          >
            {chatMessages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.bubble,
                  m.role === 'me'
                    ? [styles.meBubble, { backgroundColor: colors.primary }]
                    : [
                        styles.aiBubble,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ],
                ]}
              >
                <Text
                  style={[
                    styles.bubbleText,
                    { color: m.role === 'me' ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {m.text}
                </Text>
                {m.sourceTitle && (
                  <Text style={[styles.sourceTag, { color: colors.accent }]}>
                    Source: {m.sourceTitle}
                  </Text>
                )}
              </View>
            ))}

            {typing && (
              <View
                style={[
                  styles.bubble,
                  styles.aiBubble,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <TypingDots />
              </View>
            )}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {quickChips.map((chip) => (
              <Pressable
                key={chip}
                onPress={() => ask(chip)}
                style={[
                  styles.chip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.sub }]}>{chip}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={t('chat.ph')}
              placeholderTextColor={colors.faint}
              onSubmitEditing={() => ask(input)}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
            <Pressable
              onPress={() => ask(input)}
              style={[styles.sendBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    height: '78%',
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
    gap: 9,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 17.5,
    flex: 1,
  },
  log: {
    flex: 1,
    marginTop: 8,
  },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderBottomLeftRadius: 4,
  },
  meBubble: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  bubbleText: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 13.5,
    lineHeight: 20,
  },
  sourceTag: {
    fontFamily: FontFamily.uiBold,
    fontSize: 10.5,
    marginTop: 5,
  },
  typingRow: {
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: FontFamily.uiBold,
    fontSize: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.uiMedium,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
