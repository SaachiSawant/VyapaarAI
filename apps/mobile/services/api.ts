import axios from 'axios';
import { Platform } from 'react-native';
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
  selling_price?: number | null;
  opening_qty?: number;
  parchi_in_qty?: number;
  voice_out_qty?: number;
  sold_today?: number;
  shelf_life_days?: number;
  data_source?: string;
  last_synced_at?: string | null;
  expiry_date?: string | null;
  supplier_name?: string | null;
  supplier_phone?: string | null;
  reorder_level: number;
}

export interface ParchiOcrResponseDTO {
  success: boolean;
  ocr_provider: string;
  supplier_name: string;
  items_extracted: {
    sku: string;
    item_name: string;
    category: string;
    qty: number;
    unit_cost: number;
    selling_price: number;
    shelf_life_days: number;
    expiry_date: string;
  }[];
  total_bill_amount: number;
  message: string;
}

export interface VoiceBillResponseDTO {
  transcript: string;
  stt_provider: string;
  customer_name: string;
  is_udhar: boolean;
  items: {
    sku: string;
    item_name: string;
    qty: number;
    unit_price: number;
    line_total: number;
    remaining_stock: number;
  }[];
  total_amount: number;
  order_id: string;
  dynamic_upi_uri: string;
  message: string;
}

export interface ClosingCountResponseDTO {
  sku: string;
  item_name: string;
  opening_qty: number;
  parchi_in_qty: number;
  closing_qty: number;
  sold_today: number;
  formula_text: string;
  expiry_risk_note: string;
}

export interface PerformanceInsightCardDTO {
  id: string;
  tone: 'success' | 'warning' | 'accent' | 'violet' | string;
  title_hi: string;
  title_en: string;
  body_hi: string;
  body_en: string;
  source_tag: string;
}

export interface PeriodTrendDTO {
  period: string;
  revenue: number;
  transactions: number;
  upi_share_pct: number;
  parchi_in_units: number;
  top_sku_name: string;
}

export interface StoreIntelligenceDTO {
  generated_at: string;
  data_streams: string[];
  today_revenue: number;
  yesterday_revenue: number;
  peak_hour_label: string;
  slow_hour_label: string;
  whats_working: {
    sku: string;
    name: string;
    sold_today: number;
    revenue_window: number;
    stock_qty: number;
    data_source: string;
  }[];
  whats_not_working: {
    sku: string;
    name: string;
    sold_today: number;
    stock_qty: number;
    parchi_in_qty: number;
    data_source: string;
    status_tag: string;
  }[];
  monthly_trends: PeriodTrendDTO[];
  yearly_trends: PeriodTrendDTO[];
  insights: PerformanceInsightCardDTO[];
  tracked_perishables: InventoryItemDTO[];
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

export interface SettlementBatchDTO {
  id: number;
  utr?: string | null;
  batch_date: string;
  gross_amount: number;
  mdr_fee: number;
  net_amount: number;
  txn_count: number;
  payment_modes: string;
  status: 'settled' | 'in_transit' | 'on_hold' | string;
  bank_account_last4: string;
  expected_at?: string | null;
  hold_reason?: string | null;
}

export interface SettlementDetectiveDTO {
  settled_total: number;
  in_transit_total: number;
  on_hold_total: number;
  latest_utr?: string | null;
  bank_account_last4: string;
  next_payout_eta: string;
  summary_hi: string;
  summary_en: string;
  batches: SettlementBatchDTO[];
}

export interface KhataEntryDTO {
  id: number;
  created_at: string;
  customer_name: string;
  customer_phone_masked: string;
  amount: number;
  direction: 'udhar' | 'jama' | string;
  item_note?: string | null;
  due_days: number;
  status: 'pending' | 'reminded' | 'settled' | string;
  raw_transcript?: string | null;
  draft_whatsapp: string;
}

export interface KhataListDTO {
  items: KhataEntryDTO[];
  total_pending_udhar: number;
  pending_count: number;
}

export interface AgentChatResponseDTO {
  answer: string;
  source_title?: string | null;
  grounded: boolean;
  model_used: string;
}

export interface PaytmImportResultDTO {
  imported_count: number;
  skipped_duplicates: number;
  exceptions_captured?: number;
  total_amount: number;
  source: string;
  message: string;
}

export interface PaymentExceptionDTO {
  id: number;
  created_at: string;
  txnid: string;
  order_id?: string | null;
  amount: number;
  payment_mode: string;
  exception_type: 'failed_upi' | 'pending_upi' | 'refund' | 'dispute' | string;
  reason_code?: string | null;
  explanation_hi: string;
  explanation_en: string;
  needs_ticket: boolean;
  ticket_draft?: string | null;
  ticket_ref?: string | null;
  status: 'explained' | 'ticket_drafted' | 'ticket_submitted' | string;
  source: string;
}

export interface ExceptionsFeedDTO {
  items: PaymentExceptionDTO[];
  deflected_count: number;
  actionable_count: number;
  submitted_count: number;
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
      'नमस्ते देवेंद्र जी। आज की Paytm कमाई 12,847 रुपये रही — पिछले शुक्रवार से 12 प्रतिशत ज़्यादा। 214 ग्राहक आए, औसत बिल 41 रुपये रहा। ध्यान दें: Amul Milk के 48 पैकेट आज शाम 6 बजे expire होंगे — 1,440 रुपये का नुकसान बचाएँ। सुझाव: शाम 4 से 7 बजे डेयरी पर 15 प्रतिशत discount offer Paytm और WhatsApp से भेजें। आपका अनुमानित loan readiness score 100 में से 78 है — PDF फ़ाइल बनवाकर score 82 तक पहुँचाएँ।',
    english_transcript:
      "Good morning Devendra ji. Today's Paytm revenue is ₹12,847 — 12% above last Friday. 214 customers paid via Paytm QR, with an average bill of ₹41. Heads up: 48 milk packets expire at 6 PM today — save ₹1,440 loss. Suggestion: send a 15% dairy offer from 4 to 7 PM. Your illustrative loan readiness score is 78 out of 100 — build the lender PDF to reach 82.",
    revenue: 12847,
    revenue_change_pct: 12,
    customers: 214,
    alert_count: 2,
    credit_score: 78,
    tts_provider: 'web_speech_fallback',
  } as MorningDigestDTO,

  settlements: {
    settled_total: 41690,
    in_transit_total: 11607,
    on_hold_total: 1240,
    latest_utr: 'AXISN2611287742',
    bank_account_last4: '4821',
    next_payout_eta: 'Tomorrow 8:00 AM',
    summary_hi:
      'बैंक खाता XX4821 में पिछले 3 दिन में ₹41,690 आ चुके हैं (UTR AXISN2611287742)। आज की ₹11,607 की UPI कमाई रास्ते में है (कल 8 AM)। ₹1,240 Card/Wallet T+1 क्लियरिंग पर होल्ड हैं।',
    summary_en:
      '₹41,690 settled to bank XX4821 (UTR AXISN2611287742). Today ₹11,607 UPI is in transit for 8 AM tomorrow; ₹1,240 Card/Wallet on T+1 clearing.',
    batches: [],
  } as SettlementDetectiveDTO,

  khata: {
    items: [
      {
        id: 1,
        created_at: new Date().toISOString(),
        customer_name: 'Sharma ji',
        customer_phone_masked: '987-***-3210',
        amount: 840,
        direction: 'udhar',
        item_note: 'Aashirvaad Atta 10kg + Fortune Oil',
        due_days: 9,
        status: 'pending',
        draft_whatsapp:
          'नमस्ते Sharma ji जी 🙏\nलक्ष्मी किराना, करोल बाग़ से देवेंद्र जी बोल रहा हूँ।\nआपका ₹840 (Aashirvaad Atta 10kg + Fortune Oil) का हिसाब (9 दिन से बाकी) बाकी है। सुविधा अनुसार Paytm QR पर जमा करा दीजिएगा। धन्यवाद!',
      },
      {
        id: 2,
        created_at: new Date().toISOString(),
        customer_name: 'Verma Aunty',
        customer_phone_masked: '981-***-3344',
        amount: 420,
        direction: 'udhar',
        item_note: 'Amul Milk + Paneer + Bread',
        due_days: 5,
        status: 'pending',
        draft_whatsapp:
          'नमस्ते Verma Aunty जी 🙏\nलक्ष्मी किराना, करोल बाग़ से देवेंद्र जी बोल रहा हूँ।\nआपका ₹420 (Amul Milk + Paneer + Bread) का हिसाब (5 दिन से बाकी) बाकी है। सुविधा अनुसार Paytm QR पर जमा करा दीजिएगा। धन्यवाद!',
      },
    ],
    total_pending_udhar: 1260,
    pending_count: 2,
  } as KhataListDTO,

  exceptions: {
    items: [
      {
        id: 3,
        created_at: new Date().toISOString(),
        txnid: 'PTM_DSP_402',
        order_id: 'ORD_DSP_402',
        amount: 640,
        payment_mode: 'UPI',
        exception_type: 'dispute',
        reason_code: 'CUSTOMER_DISPUTE_HOLD',
        explanation_hi: 'ग्राहक ने ₹640 भुगतान पर विवाद दर्ज किया है। Paytm सपोर्ट टिकट तैयार है।',
        explanation_en: 'Customer raised a dispute on ₹640 UPI payment. Support ticket is drafted for your approval.',
        needs_ticket: true,
        ticket_draft: 'Paytm Merchant Dispute Response | TXNID: PTM_DSP_402 | Order: ORD_DSP_402 | Amount: ₹640.00 | Evidence: Counter UPI QR delivery completed.',
        ticket_ref: null,
        status: 'ticket_drafted',
        source: 'seed',
      },
      {
        id: 1,
        created_at: new Date().toISOString(),
        txnid: 'PTM_FAIL_108',
        order_id: 'ORD_FAIL_108',
        amount: 90,
        payment_mode: 'UPI',
        exception_type: 'failed_upi',
        reason_code: 'BANK_TIMEOUT_U30',
        explanation_hi: 'ग्राहक के बैंक से टाइमआउट हुआ — पैसे कटे हों तो 48 घंटे में ग्राहक को वापस जाएँगे; कॉल की ज़रूरत नहीं।',
        explanation_en: 'Customer bank timed out (U30) — auto-reverses in 48h if debited; no support call needed.',
        needs_ticket: false,
        ticket_draft: null,
        ticket_ref: null,
        status: 'explained',
        source: 'seed',
      },
    ],
    deflected_count: 1,
    actionable_count: 1,
    submitted_count: 0,
  } as ExceptionsFeedDTO,

  intelligence: {
    generated_at: new Date().toISOString(),
    data_streams: ['Paytm Transactions', 'Parchi OCR + Closing Sync'],
    today_revenue: 12847,
    yesterday_revenue: 11470,
    peak_hour_label: '9:00',
    slow_hour_label: '16:00',
    whats_working: [],
    whats_not_working: [],
    monthly_trends: [],
    yearly_trends: [],
    insights: [
      {
        id: 'working_sku',
        tone: 'success',
        title_hi: 'क्या चल रहा है · Amul Milk 500ml',
        title_en: 'Working · Amul Milk 500ml',
        body_hi: 'पर्ची 60 में से 12 बिके (पीक 9:00)',
        body_en: '12 sold from 60 parchi (Peak 9:00)',
        source_tag: 'Source: parchi_ocr + Paytm',
      },
      {
        id: 'not_working',
        tone: 'warning',
        title_hi: 'ध्यान दें · धीमा समय 16:00',
        title_en: 'Needs Action · Slow 16:00',
        body_hi: 'शाम एक्सपायरी व कम स्टॉक पर एक्शन तैयार',
        body_en: 'Expiry & low stock actions ready',
        source_tag: 'Source: parchi_ocr',
      },
    ],
    tracked_perishables: [
      {
        id: 1,
        sku: 'AMUL_MILK_500',
        name: 'Amul Milk 500ml',
        category: 'Dairy',
        stock_qty: 48,
        unit_cost: 28,
        selling_price: 32,
        opening_qty: 0,
        parchi_in_qty: 60,
        voice_out_qty: 12,
        sold_today: 12,
        data_source: 'parchi_ocr',
        reorder_level: 50,
      },
    ],
  } as StoreIntelligenceDTO,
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

  fetchSettlementDetective: () =>
    tryGet<SettlementDetectiveDTO>('/api/settlements/detective', MOCK_FALLBACK.settlements),

  importSamplePaytmCsv: async (): Promise<{ data: PaytmImportResultDTO; live: boolean }> => {
    try {
      const sampleRes = await axios.get<{ csv_text: string }>(`${getBaseUrl()}/api/transactions/sample-paytm-csv`, {
        timeout: 3000,
      });
      const res = await axios.post<PaytmImportResultDTO>(
        `${getBaseUrl()}/api/transactions/import-csv`,
        { csv_text: sampleRes.data.csv_text },
        { timeout: 6000 }
      );
      useAppStore.getState().setBackendLive(true);
      return { data: res.data, live: true };
    } catch {
      return {
        data: {
          imported_count: 5,
          skipped_duplicates: 1,
          total_amount: 724,
          source: 'paytm_csv',
          message: 'Offline demo: 5 Paytm CSV rows simulated (₹724)',
        },
        live: false,
      };
    }
  },

  triggerPaytmWebhook: (amount = 145) =>
    tryPost(
      '/api/webhooks/paytm',
      {
        ORDERID: `ORD_PTM_${Date.now().toString().slice(-5)}`,
        TXNID: `PTM_WH_${Date.now()}`,
        TXNAMOUNT: amount.toFixed(2),
        PAYMENTMODE: 'UPI',
        STATUS: 'TXN_SUCCESS',
        ITEM_NAME: 'Paytm PG Webhook QR Pay',
      },
      {
        received: true,
        duplicate: false,
        txnid: `SIM_${Date.now()}`,
        order_id: 'ORD_SIM',
        amount,
        status: 'TXN_SUCCESS',
        settlement_status: 'in_transit',
      }
    ),

  chatWithAgent: (question: string, lang: 'hi' | 'en', history: { role: string; text: string }[] = []) =>
    tryPost<AgentChatResponseDTO>(
      '/api/agent/chat',
      { question, lang, history },
      { answer: '', source_title: undefined, grounded: false, model_used: 'offline-fallback' },
      25000
    ),

  fetchKhata: () => tryGet<KhataListDTO>('/api/khata', MOCK_FALLBACK.khata, 5000),

  parseKhataVoiceOrText: async (opts: {
    transcript?: string;
    audioUri?: string;
  }): Promise<{
    data: { transcript: string; entry: KhataEntryDTO; stt_provider: string } | null;
    live: boolean;
    error?: string;
  }> => {
    try {
      if (opts.audioUri) {
        const form = new FormData();
        if (Platform.OS === 'web') {
          const blob = await fetch(opts.audioUri).then((r) => r.blob());
          const cleanMime = (blob.type || 'audio/webm').split(';')[0] || 'audio/webm';
          const ext = cleanMime.includes('wav') ? 'wav' : cleanMime.includes('mp4') ? 'm4a' : 'webm';
          const typedBlob = new Blob([blob], { type: cleanMime });
          form.append('audio', typedBlob, `udhar_voice.${ext}`);
        } else {
          form.append('audio', {
            uri: opts.audioUri,
            name: 'udhar_voice.m4a',
            type: 'audio/mp4',
          } as any);
        }
        // Use native fetch without manual Content-Type so browser/RN sets multipart boundary automatically
        const resp = await fetch(`${getBaseUrl()}/api/khata/voice-parse`, {
          method: 'POST',
          body: form,
        });
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          useAppStore.getState().setBackendLive(true);
          return { data: null, live: true, error: json?.detail || `HTTP ${resp.status}` };
        }
        useAppStore.getState().setBackendLive(true);
        return { data: json, live: true };
      }
      const res = await axios.post(
        `${getBaseUrl()}/api/khata/voice-parse`,
        { transcript: opts.transcript || '' },
        { timeout: 15000 }
      );
      useAppStore.getState().setBackendLive(true);
      return { data: res.data, live: true };
    } catch (err: any) {
      if (err?.response) {
        useAppStore.getState().setBackendLive(true);
        return { data: null, live: true, error: err.response?.data?.detail || err.message };
      }
      useAppStore.getState().setBackendLive(false);
      return { data: null, live: false };
    }
  },

  sendKhataReminder: (entryId: number, customBody?: string) =>
    tryPost(
      `/api/khata/${entryId}/remind`,
      { merchant_confirmed: true, custom_body: customBody },
      { success: true }
    ),

  settleKhataEntry: (entryId: number) =>
    tryPost(`/api/khata/${entryId}/settle`, {}, { success: true }),

  fetchPaymentExceptions: () =>
    tryGet<ExceptionsFeedDTO>('/api/settlements/exceptions', MOCK_FALLBACK.exceptions),

  submitSupportTicket: (exceptionId: number, customNote?: string) =>
    tryPost<{ success: boolean; ticket_ref: string; message: string }>(
      `/api/settlements/exceptions/${exceptionId}/ticket`,
      { merchant_confirmed: true, custom_note: customNote },
      {
        success: true,
        ticket_ref: `PTM-TKT-${String(exceptionId).padStart(4, '0')}`,
        message: `Support ticket PTM-TKT-${String(exceptionId).padStart(4, '0')} submitted (offline demo).`,
      }
    ),

  fetchStoreIntelligence: () =>
    tryGet<StoreIntelligenceDTO>('/api/stock/intelligence', MOCK_FALLBACK.intelligence, 5000),

  ingestParchiBill: async (opts: {
    imageUri?: string;
    mimeType?: string;
    billText?: string;
    useSample?: boolean;
  }): Promise<{ data: ParchiOcrResponseDTO | null; live: boolean; error?: string }> => {
    try {
      if (opts.imageUri) {
        const form = new FormData();
        if (Platform.OS === 'web') {
          const blob = await fetch(opts.imageUri).then((r) => r.blob());
          const mime = (blob.type || opts.mimeType || 'image/jpeg').split(';')[0];
          form.append('file', new Blob([blob], { type: mime }), 'parchi.jpg');
        } else {
          form.append('file', {
            uri: opts.imageUri,
            name: 'parchi.jpg',
            type: opts.mimeType || 'image/jpeg',
          } as any);
        }
        const resp = await fetch(`${getBaseUrl()}/api/stock/parchi-ocr`, {
          method: 'POST',
          body: form,
        });
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          useAppStore.getState().setBackendLive(true);
          return { data: null, live: true, error: json?.detail || `HTTP ${resp.status}` };
        }
        useAppStore.getState().setBackendLive(true);
        return { data: json, live: true };
      }
      let txt = opts.billText || '';
      if (opts.useSample && !txt) {
        const s = await axios.get<{ bill_text: string }>(`${getBaseUrl()}/api/stock/sample-parchi`, {
          timeout: 4000,
        });
        txt = s.data.bill_text;
      }
      const res = await axios.post<ParchiOcrResponseDTO>(
        `${getBaseUrl()}/api/stock/parchi-ocr`,
        { bill_text: txt },
        { timeout: 15000 }
      );
      useAppStore.getState().setBackendLive(true);
      return { data: res.data, live: true };
    } catch (err: any) {
      if (err?.response) {
        useAppStore.getState().setBackendLive(true);
        return { data: null, live: true, error: err.response?.data?.detail || err.message };
      }
      useAppStore.getState().setBackendLive(false);
      return { data: null, live: false };
    }
  },

  createVoiceBill: async (opts: {
    audioUri?: string;
    transcript?: string;
  }): Promise<{ data: VoiceBillResponseDTO | null; live: boolean; error?: string }> => {
    try {
      if (opts.audioUri) {
        const form = new FormData();
        if (Platform.OS === 'web') {
          const blob = await fetch(opts.audioUri).then((r) => r.blob());
          const mime = (blob.type || 'audio/webm').split(';')[0] || 'audio/webm';
          const ext = mime.includes('wav') ? 'wav' : mime.includes('mp4') ? 'm4a' : 'webm';
          form.append('audio', new Blob([blob], { type: mime }), `bill_voice.${ext}`);
        } else {
          form.append('audio', {
            uri: opts.audioUri,
            name: 'bill_voice.m4a',
            type: 'audio/mp4',
          } as any);
        }
        const resp = await fetch(`${getBaseUrl()}/api/stock/voice-bill`, {
          method: 'POST',
          body: form,
        });
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          useAppStore.getState().setBackendLive(true);
          return { data: null, live: true, error: json?.detail || `HTTP ${resp.status}` };
        }
        useAppStore.getState().setBackendLive(true);
        return { data: json, live: true };
      }
      const res = await axios.post<VoiceBillResponseDTO>(
        `${getBaseUrl()}/api/stock/voice-bill`,
        { transcript: opts.transcript || '' },
        { timeout: 15000 }
      );
      useAppStore.getState().setBackendLive(true);
      return { data: res.data, live: true };
    } catch (err: any) {
      if (err?.response) {
        useAppStore.getState().setBackendLive(true);
        return { data: null, live: true, error: err.response?.data?.detail || err.message };
      }
      useAppStore.getState().setBackendLive(false);
      return { data: null, live: false };
    }
  },

  submitClosingCount: (sku: string, closingQty: number, note?: string) =>
    tryPost<ClosingCountResponseDTO | null>(
      '/api/stock/closing-count',
      { sku, closing_qty: closingQty, note },
      null,
      8000
    ),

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
