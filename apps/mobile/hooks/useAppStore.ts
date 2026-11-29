import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { DICTIONARY, Language } from '../constants/i18n';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ActionStatus = 'pending' | 'running' | 'done' | 'dismissed';

export interface PaymentItem {
  id: string;
  name: string;
  vpa: string;
  amount: number;
  isOffer?: boolean;
  timestamp: string;
  isNew?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'ai' | 'me';
  text: string;
  sourceTitle?: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'ok' | 'warn' | 'error';
}

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000');

const SEED_PAYMENTS: PaymentItem[] = [
  { id: 'p1', name: 'Priya S.', vpa: 'priya•••582@ptyes', amount: 145, timestamp: '1m ago' },
  { id: 'p2', name: 'Rahul K.', vpa: 'rahul.k•••21@okaxis', amount: 64, timestamp: '3m ago' },
  { id: 'p3', name: 'Joshi Aunty', vpa: 'aunty.j•••12@okhdfcbank', amount: 220, timestamp: '6m ago' },
];

interface AppState {
  // Preferences (persisted)
  lang: Language;
  themePreference: ThemePreference;
  simEnabled: boolean;
  backendUrl: string;

  // Backend connectivity
  backendLive: boolean;

  // Store Metrics
  revenue: number;
  revenueBase: number;
  weeklyRevenue: number;
  customers: number;
  avgTicket: number;
  upiShare: number;
  payments: PaymentItem[];

  // Agentic Actions State
  offerStatus: ActionStatus;
  offerRedemptions: number;
  offerRecovered: number;
  reorderStatus: ActionStatus;
  creditScore: number;
  creditLimit: number;
  creditFileStatus: 'idle' | 'running' | 'done';

  // Trust & Audit
  piiMasked: boolean;
  bellCount: number;

  // Briefing & Chat
  isPlayingBrief: boolean;
  spokenSentenceIdx: number;
  chatMessages: ChatMessage[];

  // UI Overlays
  toasts: ToastItem[];
  confettiTrigger: number;

  // Actions
  setLang: (lang: Language) => void;
  setThemePreference: (pref: ThemePreference) => void;
  toggleSim: () => void;
  setBackendUrl: (url: string) => void;
  setBackendLive: (live: boolean) => void;
  pushPayment: (payment: PaymentItem) => void;
  setMetricsFromApi: (data: {
    revenue: number;
    customers: number;
    avgTicket?: number;
  }) => void;
  setOfferStatus: (status: ActionStatus) => void;
  incrementOfferRedemption: (amount: number) => void;
  finishOffer: () => void;
  setReorderStatus: (status: ActionStatus) => void;
  setCreditFileStatus: (status: 'idle' | 'running' | 'done') => void;
  upgradeCreditAfterFile: () => void;
  togglePiiMask: () => void;
  clearBell: () => void;
  setPlayingBrief: (playing: boolean, idx?: number) => void;
  addChatMessage: (msg: ChatMessage) => void;
  showToast: (message: string, type?: 'ok' | 'warn' | 'error') => void;
  dismissToast: (id: string) => void;
  triggerConfetti: () => void;
  recordCustomerPayment: (amount: number) => void;
  resetDemo: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      lang: 'hi', // Merchant-first: Hindi default on launch
      themePreference: 'system',
      simEnabled: true,
      backendUrl: DEFAULT_API_URL,
      backendLive: false,

      revenue: 12847,
      revenueBase: 12847,
      weeklyRevenue: 84620,
      customers: 214,
      avgTicket: 41,
      upiShare: 92,
      payments: SEED_PAYMENTS,

      offerStatus: 'pending',
      offerRedemptions: 0,
      offerRecovered: 0,
      reorderStatus: 'pending',
      creditScore: 78,
      creditLimit: 350000,
      creditFileStatus: 'idle',

      piiMasked: true,
      bellCount: 2,

      isPlayingBrief: false,
      spokenSentenceIdx: -1,
      chatMessages: [],

      toasts: [],
      confettiTrigger: 0,

      setLang: (lang) => set({ lang }),
      setThemePreference: (themePreference) => set({ themePreference }),
      toggleSim: () => set((s) => ({ simEnabled: !s.simEnabled })),
      setBackendUrl: (backendUrl) => set({ backendUrl }),
      setBackendLive: (backendLive) => set({ backendLive }),

      pushPayment: (payment) =>
        set((s) => ({
          payments: [payment, ...s.payments].slice(0, 8),
          revenue: s.revenue + payment.amount,
          weeklyRevenue: s.weeklyRevenue + payment.amount,
        })),

      setMetricsFromApi: ({ revenue, customers, avgTicket }) =>
        set((s) => ({
          revenue: Math.max(revenue, s.revenueBase === 12847 ? revenue : s.revenue),
          customers: customers || s.customers,
          avgTicket: avgTicket || s.avgTicket,
        })),

      setOfferStatus: (offerStatus) => set({ offerStatus }),

      incrementOfferRedemption: (amount) =>
        set((s) => {
          const nextRedemptions = Math.min(41, s.offerRedemptions + 1);
          return {
            offerRedemptions: nextRedemptions,
            offerRecovered: s.offerRecovered + amount,
            revenue: s.revenue + amount,
            weeklyRevenue: s.weeklyRevenue + amount,
            payments: [
              {
                id: `offer-${Date.now()}-${Math.random()}`,
                name: 'Offer Regular',
                vpa: 'via Paytm Offer',
                amount,
                isOffer: true,
                timestamp: 'just now',
                isNew: true,
              },
              ...s.payments,
            ].slice(0, 8),
          };
        }),

      finishOffer: () =>
        set((s) => ({
          offerStatus: 'done',
          revenue: Math.max(s.revenue, s.revenueBase + 2143 + 320),
          confettiTrigger: s.confettiTrigger + 1,
        })),

      setReorderStatus: (reorderStatus) => set({ reorderStatus }),
      setCreditFileStatus: (creditFileStatus) => set({ creditFileStatus }),

      upgradeCreditAfterFile: () =>
        set((s) => ({
          creditFileStatus: 'done',
          creditScore: 82,
          creditLimit: 450000,
          confettiTrigger: s.confettiTrigger + 1,
        })),

      togglePiiMask: () => set((s) => ({ piiMasked: !s.piiMasked })),
      clearBell: () => set({ bellCount: 0 }),
      setPlayingBrief: (isPlayingBrief, idx) =>
        set((s) => ({
          isPlayingBrief,
          spokenSentenceIdx: idx !== undefined ? idx : isPlayingBrief ? s.spokenSentenceIdx : -1,
        })),

      addChatMessage: (msg) =>
        set((s) => ({ chatMessages: [...s.chatMessages, msg] })),

      showToast: (message, type = 'ok') => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, type }] }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 2800);
      },

      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      triggerConfetti: () =>
        set((s) => ({ confettiTrigger: s.confettiTrigger + 1 })),

      recordCustomerPayment: (amount) =>
        set((s) => ({
          revenue: s.revenue + amount,
          weeklyRevenue: s.weeklyRevenue + amount,
          offerRecovered: s.offerRecovered + amount,
          offerRedemptions:
            s.offerStatus === 'running'
              ? Math.min(41, s.offerRedemptions + 1)
              : s.offerRedemptions,
          payments: [
            {
              id: `cust-${Date.now()}`,
              name: 'Regular Customer',
              vpa: 'priya•••582@ptyes',
              amount,
              isOffer: true,
              timestamp: 'just now',
              isNew: true,
            },
            ...s.payments,
          ].slice(0, 8),
        })),

      resetDemo: () =>
        set({
          revenue: 12847,
          revenueBase: 12847,
          weeklyRevenue: 84620,
          customers: 214,
          avgTicket: 41,
          payments: SEED_PAYMENTS,
          offerStatus: 'pending',
          offerRedemptions: 0,
          offerRecovered: 0,
          reorderStatus: 'pending',
          creditScore: 78,
          creditLimit: 350000,
          creditFileStatus: 'idle',
          bellCount: 2,
          isPlayingBrief: false,
          spokenSentenceIdx: -1,
          chatMessages: [],
        }),
    }),
    {
      name: 'vyapaar-ai-prefs-v2',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        lang: state.lang,
        themePreference: state.themePreference,
        simEnabled: state.simEnabled,
        backendUrl: state.backendUrl,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<AppState>) || {};
        const isProdEnvUrl =
          DEFAULT_API_URL.startsWith('https://') ||
          (!DEFAULT_API_URL.includes('localhost') && !DEFAULT_API_URL.includes('10.0.2.2'));
        const isStaleLocal =
          !persisted.backendUrl ||
          persisted.backendUrl.includes('localhost') ||
          persisted.backendUrl.includes('10.0.2.2');
        return {
          ...currentState,
          ...persisted,
          backendUrl: isProdEnvUrl && isStaleLocal ? DEFAULT_API_URL : (persisted.backendUrl || currentState.backendUrl),
        };
      },
    }
  )
);

export function useT() {
  const lang = useAppStore((s) => s.lang);
  return (key: string): string => DICTIONARY[lang]?.[key] ?? DICTIONARY.en[key] ?? key;
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}
