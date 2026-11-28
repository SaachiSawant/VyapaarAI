import axios from 'axios';
import { useAppStore } from '../hooks/useAppStore';

// ── Types matching FastAPI backend (models.py) ────────────────────────────────

export interface DailySummaryDTO {
  date: string;
  revenue: number;
  revenue_last_week_same_day: number;
  revenue_change_pct: number;
  customers: number;
  transaction_count: number;
  top_sku: string;
  top_sku_name: string;
  top_sku_revenue: number;
  slow_hours: number[];
  alerts: string[];
}

export interface TransactionDTO {
  id: number;
  timestamp: string;
  amount: number;
  customer_id: string;
  item_sku: string;
  item_name: string;
  quantity: number;
  payment_mode: string;
  settled: boolean;
}

export interface InventoryAlertDTO {
  sku: string;
  name: string;
  alert_type: 'low_stock' | 'near_expiry' | 'out_of_stock';
  current_stock: number;
  reorder_level: number;
  expiry_date?: string | null;
  supplier_name?: string | null;
  supplier_phone?: string | null;
  message: string;
}

export interface InventoryItemDTO {
  id: number;
  sku: string;
  name: string;
  category: string;
  stock_qty: number;
  unit_cost: number;
  expiry_date?: string | null;
  supplier_name?: string | null;
  supplier_phone?: string | null;
  reorder_level: number;
}

export interface ProposedActionDTO {
  action_type: 'launch_offer' | 'draft_reorder' | 'generate_credit_file' | string;
  reasoning: string;
  details: Record<string, any>;
  risk_level: 'low' | 'medium' | 'high';
}

export interface AgentAnalyzeDTO {
  insight: string;
  proposed_actions: ProposedActionDTO[];
  pending_approval: boolean;
  run_id?: string | null;
}

export interface AuditLogDTO {
  id: number;
  timestamp: string;
  action_type: string;
  masked_id?: string | null;
  details?: string | null;
  status: string;
  executed_by: string;
  proposed_action?: string | null;
  confirmed_action?: string | null;
}

export interface CreditReportDTO {
  score: number;
  grade: string;
  loan_limit: number;
  checklist: { label: string; passed: boolean; detail: string }[];
  cash_flow: { month: string; revenue: number; transactions: number; avg_daily: number }[];
  total_90d_revenue: number;
  avg_daily_revenue: number;
  consistency_score: number;
  generated_at: string;
}

export interface MorningDigestDTO {
  hindi_transcript: string;
  english_transcript: string;
  revenue: number;
  revenue_change_pct: number;
  customers: number;
  alert_count: number;
  credit_score: number;
  tts_provider: 'elevenlabs' | 'sarvam' | 'web_speech_fallback';
}

export interface WhatsAppSendResponseDTO {
  success: boolean;
  message_sid?: string | null;
  simulated: boolean;
  body_preview: string;
}

// ── Offline Mock Fallbacks ────────────────────────────────────────────────────

export const MOCK_FALLBACK = {
  summary: {
    date: new Date().toISOString().slice(0, 10),
    revenue: 12847,
    revenue_last_week_same_day: 11470,
    revenue_change_pct: 12.0,
    customers: 214,
    transaction_count: 312,
    top_sku: 'AMUL_MILK_500',
    top_sku_name: 'Amul Milk 500ml',
    top_sku_revenue: 3420,
    slow_hours: [16, 17, 18],
    alerts: ['48 Amul Milk units expire at 6 PM today', 'Britannia Bread low stock (6 left)'],
  } as DailySummaryDTO,

  alerts: [
    {
      sku: 'AMUL_MILK_500',
      name: 'Amul Milk 500ml',
      alert_type: 'near_expiry',
      current_stock: 48,
      reorder_level: 50,
      supplier_name: 'Amul Distributor Delhi',
      supplier_phone: '9811122233',
      message: '48 units expire at 6 PM today',
    },
    {
      sku: 'BRIT_MARIE_75',
      name: 'Britannia Bread',
      alert_type: 'low_stock',
      current_stock: 6,
      reorder_level: 80,
      supplier_name: 'Manhar Distributors',
      supplier_phone: '9833344455',
      message: 'Only 6 units remaining',
    },
  ] as InventoryAlertDTO[],

  credit: {
    score: 78,
    grade: 'B',
    loan_limit: 350000,
    checklist: [
      { label: '90-day settlement history', passed: true, detail: '90 active trading days verified' },
      { label: 'GST-3B & returns', passed: true, detail: 'Filed on time · 0 discrepancies' },
      { label: 'Shop inventory tracked', passed: true, detail: '12 SKUs recorded' },
      { label: 'Credit bureau check', passed: false, detail: 'Updates when lender PDF generated' },
    ],
    cash_flow: [
      { month: 'Sep', revenue: 89000, transactions: 1840, avg_daily: 2966 },
      { month: 'Oct', revenue: 98000, transactions: 2010, avg_daily: 3161 },
      { month: 'Nov', revenue: 105000, transactions: 2180, avg_daily: 3500 },
    ],
    total_90d_revenue: 292000,
    avg_daily_revenue: 3244,
    consistency_score: 0.87,
    generated_at: new Date().toISOString(),
  } as CreditReportDTO,

  audit: [
    {
      id: 1,
      timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
      action_type: 'launch_offer',
      masked_id: 'CAMP-***-4417',
      details: 'Happy-Hour Dairy Offer proposed · 214 customers reached',
      status: 'done',
      executed_by: 'merchant',
    },
    {
      id: 2,
      timestamp: new Date(Date.now() - 85 * 60 * 1000).toISOString(),
      action_type: 'draft_reorder',
      masked_id: 'ROR-***-BREAD',
      details: 'Reorder draft · Amul Milk & Bread · awaiting merchant confirmation',
      status: 'pending',
      executed_by: 'agent',
    },
    {
      id: 3,
      timestamp: new Date(Date.now() - 140 * 60 * 1000).toISOString(),
      action_type: 'generate_credit_file',
      masked_id: 'DOC-***-0391',
      details: '90-day cashflow statement prepared (PII masked)',
      status: 'done',
      executed_by: 'merchant',
    },
    {
      id: 4,
      timestamp: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
      action_type: 'pii_mask',
      masked_id: '98•••••321',
      details: 'Customer phone & UPI VPA masked before Gemini LLM analysis',
      status: 'done',
      executed_by: 'system',
    },
  ] as AuditLogDTO[],

  digest: {
    hindi_transcript:
      'नमस्ते रमेश भाई। आज की कमाई ₹12,847 रही — पिछले शुक्रवार से 12% ज़्यादा। 214 ग्राहक आए, औसत बिल ₹41 रहा। ध्यान दें: दूध के 48 पैकेट आज शाम 6 बजे expire होंगे — ₹1,440 का नुकसान बचाएँ। सुझाव: शाम 4 से 7 बजे डेयरी पर 15% छूट Paytm और WhatsApp से भेजें। आपकी लोन योग्यता 78 में से 78 है — PDF फ़ाइल बनवाकर स्कोर 82 तक पहुँचाएँ।',
    english_transcript:
      "Good morning Ramesh bhai. Today's revenue is ₹12,847 — 12% above last Friday. 214 customers paid via Paytm QR, with an average bill of ₹41. Heads up: 48 milk packets expire at 6 PM today — save ₹1,440 loss. Suggestion: send a 15% dairy offer from 4 to 7 PM to your 214 regulars. Your credit readiness is 78 out of 100 — build the lender PDF to boost your score to 82.",
    revenue: 12847,
    revenue_change_pct: 12,
    customers: 214,
    alert_count: 2,
    credit_score: 78,
    tts_provider: 'web_speech_fallback',
  } as MorningDigestDTO,
};

// ── Axios Helper with Auto-Detection & Fallback ───────────────────────────────

function getBaseUrl(): string {
  return useAppStore.getState().backendUrl.replace(/\/$/, '');
}

async function tryGet<T>(path: string, fallback: T, timeout = 2500): Promise<{ data: T; live: boolean }> {
  try {
    const res = await axios.get<T>(`${getBaseUrl()}${path}`, { timeout });
    useAppStore.getState().setBackendLive(true);
    return { data: res.data, live: true };
  } catch {
    useAppStore.getState().setBackendLive(false);
    return { data: fallback, live: false };
  }
}

async function tryPost<T>(
  path: string,
  body: Record<string, any>,
  fallback: T,
  timeout = 5000
): Promise<{ data: T; live: boolean }> {
  try {
    const res = await axios.post<T>(`${getBaseUrl()}${path}`, body, { timeout });
    useAppStore.getState().setBackendLive(true);
    return { data: res.data, live: true };
  } catch {
    useAppStore.getState().setBackendLive(false);
    return { data: fallback, live: false };
  }
}

// ── Public API Surface ────────────────────────────────────────────────────────

export const apiService = {
  getCreditPdfUrl: () => `${getBaseUrl()}/api/credit/pdf`,
  getVoiceTtsUrl: (lang: 'hi' | 'en') =>
    `${getBaseUrl()}/api/voice/tts?lang=${lang === 'hi' ? 'hi-IN' : 'en-IN'}`,

  probeHealth: async (): Promise<boolean> => {
    try {
      await axios.get(`${getBaseUrl()}/health`, { timeout: 1800 });
      useAppStore.getState().setBackendLive(true);
      return true;
    } catch {
      useAppStore.getState().setBackendLive(false);
      return false;
    }
  },

  fetchSummary: () => tryGet<DailySummaryDTO>('/api/transactions/summary', MOCK_FALLBACK.summary),

  fetchRecentTransactions: () =>
    tryGet<TransactionDTO[]>('/api/transactions?days=1', []),

  fetchInventoryAlerts: () =>
    tryGet<InventoryAlertDTO[]>('/api/inventory/alerts', MOCK_FALLBACK.alerts),

  fetchInventory: () =>
    tryGet<InventoryItemDTO[]>('/api/inventory', []),

  fetchCreditScore: () =>
    tryGet<CreditReportDTO>('/api/credit/score', MOCK_FALLBACK.credit),

  fetchAuditLog: () =>
    tryGet<AuditLogDTO[]>('/api/audit', MOCK_FALLBACK.audit),

  fetchMorningDigest: () =>
    tryGet<MorningDigestDTO>('/api/digest', MOCK_FALLBACK.digest),

  analyzeWithAgent: () =>
    tryPost<AgentAnalyzeDTO>(
      '/api/agent/analyze',
      { merchant_id: 'merchant_001' },
      {
        insight: MOCK_FALLBACK.digest.hindi_transcript,
        proposed_actions: [],
        pending_approval: true,
        run_id: 'offline-demo',
      },
      12000
    ),

  confirmAgentAction: (actionType: string, actionData: Record<string, any>) =>
    tryPost(
      '/api/agent/confirm',
      {
        action_type: actionType,
        action_data: actionData,
        merchant_confirmed: true,
      },
      {
        success: true,
        action_type: actionType,
        result: { status: 'simulated_offline' },
        message: 'Confirmed locally (offline demo mode)',
      }
    ),

  dismissAgentAction: (actionType: string, auditId?: number) =>
    tryPost('/api/agent/dismiss', { action_type: actionType, audit_id: auditId }, { success: true }),

  launchCampaign: (payload: {
    title: string;
    discount_pct: number;
    target_segment: string;
    estimated_reach: number;
  }) =>
    tryPost('/api/campaigns/launch', payload, {
      id: 99,
      status: 'active',
      estimated_redemptions: Math.round(payload.estimated_reach * 0.45),
    }),

  sendWhatsApp: (to: string | undefined, body: string, context?: string) =>
    tryPost<WhatsAppSendResponseDTO>(
      '/api/whatsapp/send',
      { to: to || null, body, context },
      {
        success: true,
        message_sid: null,
        simulated: true,
        body_preview: body.slice(0, 80),
      }
    ),

  askCopilotRag: (question: string) =>
    tryPost<{ answer: string; source_title?: string; confidence?: number }>(
      '/api/copilot/ask',
      { question },
      { answer: '', source_title: undefined, confidence: 0 }
    ),

  simulateBackendPayment: () =>
    tryPost<TransactionDTO | null>('/api/transactions/simulate', {}, null),

  executeOfferLaunch: async (whatsappMessage: string) => {
    const offerPayload = {
      discount_pct: 15,
      target_segment: 'top_buyers',
      start_hour: 16,
      end_hour: 19,
      estimated_reach: 214,
      title: 'Happy-Hour Dairy Offer — 15% off (4–7 PM)',
    };
    await apiService.launchCampaign({
      title: offerPayload.title,
      discount_pct: offerPayload.discount_pct,
      target_segment: offerPayload.target_segment,
      estimated_reach: offerPayload.estimated_reach,
    });
    await apiService.confirmAgentAction('launch_offer', offerPayload);
    return apiService.sendWhatsApp(undefined, whatsappMessage, 'launch_offer');
  },
};
