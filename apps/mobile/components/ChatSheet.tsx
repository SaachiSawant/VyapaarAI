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
    const historySnapshot = chatMessages.slice(-4).map((m) => ({ role: m.role, text: m.text }));
    addChatMessage({ id: `me-${Date.now()}`, role: 'me', text: q });
    setTyping(true);

    const chatRes = await apiService.chatWithAgent(q, lang, historySnapshot);
    let answer = chatRes.data.answer;
    let sourceTitle = chatRes.data.source_title ?? undefined;

    if (!chatRes.live || !answer) {
      // Offline demo fallback when backend is unreachable
      if (/paisa|settlement|utr|bank|kahan|पैसा/i.test(q)) {
        answer =
          lang === 'hi'
            ? 'बैंक खाता XX4821 में पिछले 3 दिन में ₹41,690 आ चुके हैं (UTR AXISN2611287742)। आज की ₹11,607 की कमाई कल सुबह 8 AM तक आएगी।'
            : '₹41,690 settled to bank XX4821 (UTR AXISN2611287742). Today ₹11,607 UPI is in transit (ETA tomorrow 8 AM).';
        sourceTitle = 'Offline Settlement Demo';
      } else if (/udhar|khata|baaki|उधार/i.test(q)) {
        answer =
          lang === 'hi'
            ? 'अभी 2 ग्राहकों (Sharma ji ₹840, Verma Aunty ₹420) पर कुल ₹1,260 उधार बाकी है।'
            : '2 customers (Sharma ji ₹840, Verma Aunty ₹420) owe ₹1,260 in pending Udhar.';
        sourceTitle = 'Offline Khata Demo';
      } else {
        answer =
          lang === 'hi'
            ? `ऑफ़लाइन डेमो: आज अब तक ${formatINR(revenue)} कमाई हुई है (${customers + offerRedemptions} ग्राहक) और अनुमानित लोन स्कोर ${creditScore}/100 है।`
            : `Offline demo: Today's revenue is ${formatINR(revenue)} across ${customers + offerRedemptions} customers; illustrative readiness score is ${creditScore}/100.`;
        sourceTitle = 'Offline Demo Fallback';
      }
    }

    setTyping(false);
    addChatMessage({
      id: `ai-${Date.now()}`,
      role: 'ai',
      text: answer,
      sourceTitle,
    });
  };

  const quickChips =
    lang === 'hi'
      ? ['आज कितना कमाया?', 'कल से कम क्यों?', 'मेरा पैसा कहाँ है?', 'किस पर उधार बाकी है?']
      : ['Aaj kitna kamaya?', 'Kal se kam kyun?', 'Mera paisa kahan hai?', 'Pending udhar?'];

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

          <View style={styles.chipsWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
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
          </View>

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
  chipsWrap: {
    flexShrink: 0,
    flexGrow: 0,
    paddingVertical: 8,
  },
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chipsRow: {
    gap: 8,
    alignItems: 'center',
    paddingVertical: 2,
  },
  chip: {
    alignSelf: 'center',
    paddingHorizontal: 13,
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
