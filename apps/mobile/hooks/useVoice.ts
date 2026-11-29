import { useCallback, useEffect, useRef } from 'react';
import * as Speech from 'expo-speech';
import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import { useAppStore } from './useAppStore';
import { apiService } from '../services/api';

export const BRIEF_LINES = {
  hi: [
    'नमस्ते देवेंद्र जी। आज की Paytm कमाई 12,847 रुपये रही — पिछले शुक्रवार से 12 प्रतिशत ज़्यादा।',
    '214 ग्राहक आए, औसत बिल 41 रुपये रहा।',
    'ध्यान दें: Amul Milk के 48 पैकेट आज शाम 6 बजे expire होंगे — 1,440 रुपये का रिस्क।',
    'सुझाव: शाम 4 से 7 बजे डेयरी पर 15 प्रतिशत discount offer — Paytm और WhatsApp से भेजें।',
    'अनुमान: 1,920 रुपये की वसूली, सारा दूध बिक जाएगा।',
    'और आपका अनुमानित loan readiness score 100 में से 78 है — PDF फ़ाइल बनवाकर score 82 तक पहुँचाइए।',
  ],
  en: [
    "Good morning Devendra ji. Today's Paytm revenue is ₹12,847 — 12% above last Friday.",
    '214 customers visited, average bill ₹41.',
    'Heads up: 48 milk packets expire at 6 PM today — a ₹1,440 risk.',
    'Suggestion: 15% dairy offer from 4 to 7 PM — send it via Paytm and WhatsApp.',
    'Projected recovery: ₹1,920, and zero milk wasted.',
    'Your illustrative loan readiness score is 78 out of 100 — build the lender PDF to reach 82.',
  ],
};

export function useVoice() {
  const lang = useAppStore((s) => s.lang);
  const isPlaying = useAppStore((s) => s.isPlayingBrief);
  const setPlaying = useAppStore((s) => s.setPlayingBrief);
  const backendLive = useAppStore((s) => s.backendLive);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundRef = useRef<AudioPlayer | null>(null);
  const playingRef = useRef(false);

  const stop = useCallback(async () => {
    playingRef.current = false;
    setPlaying(false, -1);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      await Speech.stop();
    } catch {
      // ignore on platforms without speech
    }
    if (soundRef.current) {
      try {
        soundRef.current.pause();
        soundRef.current.remove();
      } catch {
        // ignore
      }
      soundRef.current = null;
    }
  }, [setPlaying]);

  const speakLine = useCallback(
    (index: number, lines: string[]) => {
      if (!playingRef.current || index >= lines.length) {
        stop();
        return;
      }
      setPlaying(true, index);

      let advanced = false;
      const advance = () => {
        if (advanced || !playingRef.current) return;
        advanced = true;
        if (timerRef.current) clearTimeout(timerRef.current);
        speakLine(index + 1, lines);
      };

      try {
        Speech.speak(lines[index], {
          language: lang === 'hi' ? 'hi-IN' : 'en-IN',
          rate: 0.96,
          onDone: advance,
          onError: () => {
            timerRef.current = setTimeout(advance, 2600);
          },
        });
        // Safety fallback timer in case Web/Emulator Speech doesn't emit onDone
        timerRef.current = setTimeout(advance, 6500);
      } catch {
        timerRef.current = setTimeout(advance, 2400);
      }
    },
    [lang, setPlaying, stop]
  );

  const togglePlay = useCallback(
    async (
      customLines?: string[],
      ttsProvider?: 'elevenlabs' | 'sarvam' | 'web_speech_fallback'
    ) => {
      if (isPlaying) {
        await stop();
        return;
      }
      const lines = customLines && customLines.length > 0 ? customLines : BRIEF_LINES[lang];
      playingRef.current = true;
      setPlaying(true, 0);

      // Prefer backend neural audio (ElevenLabs / Sarvam) when configured
      if (backendLive && (ttsProvider === 'elevenlabs' || ttsProvider === 'sarvam')) {
        try {
          const player = createAudioPlayer({ uri: apiService.getVoiceTtsUrl(lang) });
          soundRef.current = player;

          let highlightStarted = false;
          const startHighlight = (durationSec: number) => {
            if (highlightStarted || !playingRef.current || soundRef.current !== player) return;
            highlightStarted = true;
            const totalMs = durationSec > 0 ? durationSec * 1000 : lines.length * 4200;
            const perLineMs = Math.max(1800, Math.floor(totalMs / Math.max(lines.length, 1)));

            const advanceHighlight = (idx: number) => {
              if (!playingRef.current || idx >= lines.length) return;
              setPlaying(true, idx);
              timerRef.current = setTimeout(() => advanceHighlight(idx + 1), perLineMs);
            };
            timerRef.current = setTimeout(() => advanceHighlight(1), perLineMs);
          };

          player.addListener('playbackStatusUpdate', (st) => {
            if (st.isLoaded && st.duration > 0 && !highlightStarted) {
              startHighlight(st.duration);
            }
            if (st.isLoaded && st.didJustFinish) {
              stop();
            }
          });

          player.play();
          if (player.duration > 0) {
            startHighlight(player.duration);
          } else {
            setTimeout(() => startHighlight(0), 600);
          }
          return;
        } catch {
          // Graceful fallback to device Speech if audio stream fails
        }
      }

      speakLine(0, lines);
    },
    [backendLive, isPlaying, lang, setPlaying, speakLine, stop]
  );

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isPlaying,
    togglePlay,
    stop,
  };
}
