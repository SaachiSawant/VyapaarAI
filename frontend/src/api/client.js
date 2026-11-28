import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || ''

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

// ─── Mock / Fallback Data ────────────────────────────────────────────────────

export const mockData = {
  transactionSummary: {
    revenue: 12847,
    change: '+12%',
    customers: 214,
    customerChange: '+8%',
    alerts: 3,
    transactions: 312,
    avgTicket: 41,
    topItem: 'Amul Milk 500ml',
  },
  hourlyRevenue: [
    { hour: '8AM', revenue: 820 },
    { hour: '9AM', revenue: 1240 },
    { hour: '10AM', revenue: 980 },
    { hour: '11AM', revenue: 1450 },
    { hour: '12PM', revenue: 1830 },
    { hour: '1PM', revenue: 1120 },
    { hour: '2PM', revenue: 760 },
    { hour: '3PM', revenue: 890 },
    { hour: '4PM', revenue: 1340 },
    { hour: '5PM', revenue: 1420 },
  ],
  inventoryAlerts: [
    {
      id: 'ia1',
      type: 'expiry',
      product: 'Amul Milk 500ml',
      quantity: 48,
      message: '48 units expire at 6 PM today',
      action: 'Launch 15% off offer',
    },
    {
      id: 'ia2',
      type: 'low_stock',
      product: 'Britannia Bread',
      quantity: 6,
      message: 'Only 6 units remaining',
      action: 'Reorder from supplier',
    },
    {
      id: 'ia3',
      type: 'expiry',
      product: 'Dahi 200g',
      quantity: 24,
      message: '24 units expire tomorrow morning',
      action: 'Bundle offer suggestion',
    },
  ],
  agentActions: [
    {
      id: 'act1',
      type: 'offer',
      action_type: 'launch_offer',
      action_data: {
        discount_pct: 15,
        target_segment: 'top_buyers',
        start_hour: 16,
        end_hour: 19,
        estimated_reach: 214,
        title: 'Friday Dhamaka — 15% Off Dairy (4-7 PM)',
      },
      title: 'Offer Engine · Milk Expiry Alert',
      reasoning:
        'Sales data shows a dip between 4–7 PM on Fridays. 48 units of Amul Milk expire at 6 PM. A 15% discount will drive urgency among your 214 regular customers.',
      details: '15% off Amul Milk 500ml · Valid 4–7 PM today',
      impact: ['Est. ₹1,920 recovered', '48 units cleared', '214 customers notified'],
      status: 'pending',
      whatsappPreview:
        '🥛 *Laxmi Kirana* — आज शाम 4–7 बजे Amul Milk 500ml पर 15% की छूट! जल्दी करें, सीमित स्टॉक।',
    },
    {
      id: 'act2',
      type: 'reorder',
      action_type: 'draft_reorder',
      action_data: {
        sku: 'AMUL_MILK_500',
        item_name: 'Amul Milk 500ml',
        supplier_name: 'Amul Distributor Delhi',
        supplier_phone: '[PHONE_NUMBER]',
        quantity: 200,
        delivery_day: 'tomorrow',
      },
      title: 'Reorder Drafter · Amul Milk',
      reasoning:
        'Current stock: 48 units expiring today. Average velocity requires restocking before tomorrow morning rush.',
      details: 'Draft WhatsApp reorder to Amul Distributor Delhi — 200 units',
      impact: ['Prevent stockout by 6 AM', 'Tomorrow morning delivery'],
      status: 'pending',
      whatsappPreview:
        'Namaste Amul Distributor Delhi! Kal subah ke liye Amul Milk 500ml ke 200 units chahiye. — Ramesh bhai, Laxmi Kirana Store',
    },
    {
      id: 'act3',
      type: 'credit',
      action_type: 'generate_credit_file',
      action_data: { period_days: 90 },
      title: 'Loan-Doc Assembler · Working Capital',
      reasoning:
        'Your 90-day UPI transaction history shows verified daily settlements. Paytm Business Loan eligibility ready.',
      details: 'PDF document package assembled — GST summary + UPI statements',
      impact: ['₹3,50,000 eligible limit', '90-day cashflow PDF'],
      status: 'done',
    },
  ],
  creditScore: {
    score: 78,
    maxScore: 100,
    loanLimit: 350000,
    basis: '90 days verified UPI transactions',
    steps: [
      { label: 'Transaction History', status: 'done', detail: '90 days · Verified' },
      { label: 'GST Summary', status: 'done', detail: 'Filed · Returns on time' },
      { label: 'Stock Valuation', status: 'done', detail: 'Inventory recorded' },
      { label: 'Repayment History', status: 'done', detail: 'No defaults · Clean' },
      { label: 'Credit Bureau', status: 'in_progress', detail: 'Awaiting bureau pull' },
    ],
    cashFlow: [
      { month: 'Sep', amount: 89200 },
      { month: 'Oct', amount: 98400 },
      { month: 'Nov', amount: 104700 },
    ],
  },
  auditLog: [
    {
      id: 'au1',
      timestamp: '10:42 AM',
      maskedId: 'OFF-***-7721',
      action: 'Offer Sent',
      status: 'success',
      details: '10% discount on Snacks for top buyers · 120 customers reached',
    },
    {
      id: 'au2',
      timestamp: '09:55 AM',
      maskedId: 'SKU-***-MILK',
      action: 'Reorder Draft',
      status: 'pending',
      details: 'WhatsApp draft prepared for Amul Distributor Delhi · awaiting confirm',
    },
    {
      id: 'au3',
      timestamp: '09:12 AM',
      maskedId: 'DOC-***-0391',
      action: 'Credit Doc',
      status: 'success',
      details: '90-day cashflow PDF generated for loan application',
    },
  ],
}

// ─── Normalizers (Backend Schema -> UI Shape) ─────────────────────────────────

export function normalizeSummary(raw, alertCountFallback = 3) {
  if (!raw) return mockData.transactionSummary
  if (typeof raw.change === 'string') return raw
  const pct = Number(raw.revenue_change_pct ?? 0)
  const sign = pct >= 0 ? '+' : ''
  const txCount = Number(raw.transaction_count ?? 0)
  const rev = Number(raw.revenue ?? 0)
  return {
    revenue: Math.round(rev),
    change: `${sign}${pct.toFixed(0)}%`,
    customers: raw.customers ?? 0,
    customerChange: '+8%',
    alerts: Array.isArray(raw.alerts) && raw.alerts.length > 0 ? raw.alerts.length : alertCountFallback,
    transactions: txCount,
    avgTicket: txCount > 0 ? Math.round(rev / txCount) : 0,
    topItem: raw.top_sku_name || 'Amul Milk 500ml',
  }
}

export function normalizeAlerts(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return mockData.inventoryAlerts
  return rawList.map((item, idx) => ({
    id: item.sku ? `${item.sku}_${item.alert_type || idx}` : `alert_${idx}`,
    type: item.alert_type === 'near_expiry' ? 'expiry' : 'low_stock',
    product: item.name || item.product || item.sku,
    quantity: item.current_stock ?? item.quantity ?? 0,
    message: item.message,
  }))
}

const ACTION_TYPE_TO_CARD_TYPE = {
  launch_offer: 'offer',
  draft_reorder: 'reorder',
  generate_credit_file: 'credit',
}

const ACTION_TYPE_TITLES = {
  launch_offer: 'Offer Engine · Targeted Promo',
  draft_reorder: 'Reorder Drafter · Supplier Order',
  generate_credit_file: 'Loan-Doc Assembler · Credit PDF',
}

function safeParseJson(str) {
  if (!str) return null
  if (typeof str === 'object') return str
  try {
    return JSON.parse(str)
  } catch {
    return null
  }
}

export function normalizeActions(auditLogs = [], proposedActions = []) {
  const cards = []
  const seenKeys = new Set()

  if (Array.isArray(auditLogs)) {
    for (const log of auditLogs) {
      const parsed = safeParseJson(log.proposed_action) || {}
      const details = parsed.details || parsed || {}
      const actionType = log.action_type
      const cardType = ACTION_TYPE_TO_CARD_TYPE[actionType] || 'offer'
      const status =
        log.status === 'done'
          ? 'done'
          : log.status === 'dismissed' || log.status === 'rejected'
          ? 'dismissed'
          : 'pending'

      let whatsappPreview
      if (actionType === 'draft_reorder') {
        const sup = details.supplier_name || 'Distributor'
        const item = details.item_name || details.sku || 'Stock'
        const qty = details.quantity || 50
        whatsappPreview = `Namaste ${sup}! Kal subah ke liye ${item} ke ${qty} units chahiye. — Ramesh bhai, Laxmi Kirana Store`
      } else if (actionType === 'launch_offer') {
        whatsappPreview = `🛒 *Laxmi Kirana* — ${details.title || `${details.discount_pct || 10}% Off`}! Aaj hi visit karein.`
      }

      const key = `${actionType}:${status}`
      seenKeys.add(key)

      cards.push({
        id: `audit_${log.id}`,
        audit_id: log.id,
        type: cardType,
        action_type: actionType,
        action_data: details,
        title: ACTION_TYPE_TITLES[actionType] || actionType,
        reasoning: parsed.reasoning || log.details || 'Recommended by Vyapaar AI agent.',
        details: log.details || parsed.reasoning || '',
        impact: details.estimated_reach
          ? [`Reach: ${details.estimated_reach} customers`, `${details.discount_pct || 10}% discount`]
          : details.quantity
          ? [`${details.quantity} units`, `Delivery: ${details.delivery_day || 'tomorrow'}`]
          : ['90-day cashflow PDF', 'Lender-ready format'],
        status,
        whatsappPreview,
      })
    }
  }

  if (Array.isArray(proposedActions)) {
    proposedActions.forEach((p, idx) => {
      const actionType = p.action_type
      if (seenKeys.has(`${actionType}:pending`)) return
      const details = p.details || {}
      const cardType = ACTION_TYPE_TO_CARD_TYPE[actionType] || 'offer'
      let whatsappPreview
      if (actionType === 'draft_reorder') {
        whatsappPreview = `Namaste ${details.supplier_name || 'Supplier'}! Kal ke liye ${details.item_name || details.sku} ke ${details.quantity || 50} units chahiye. — Laxmi Kirana`
      }
      cards.push({
        id: `proposed_${actionType}_${idx}`,
        audit_id: null,
        type: cardType,
        action_type: actionType,
        action_data: details,
        title: ACTION_TYPE_TITLES[actionType] || actionType,
        reasoning: p.reasoning || 'Proposed by LangGraph agent.',
        details:
          details.title ||
          (details.item_name ? `${details.item_name} · ${details.quantity} units` : details.reason || ''),
        impact: details.estimated_reach
          ? [`${details.estimated_reach} regulars`, `${details.discount_pct || 10}% off`]
          : ['Human-in-the-loop gated'],
        status: 'pending',
        whatsappPreview,
      })
    })
  }

  return cards.length > 0 ? cards : mockData.agentActions
}

export function normalizeCredit(raw) {
  if (!raw) return mockData.creditScore
  if (typeof raw.loanLimit === 'number') return raw
  const steps = Array.isArray(raw.checklist)
    ? raw.checklist.map((item) => ({
        label: item.label,
        status: item.passed ? 'done' : 'in_progress',
        detail: item.detail,
      }))
    : mockData.creditScore.steps

  const cashFlow =
    Array.isArray(raw.cash_flow) && raw.cash_flow.length > 0
      ? raw.cash_flow.map((m) => ({
          month: (m.month || '').split(' ')[0] || m.month,
          amount: Math.round(m.revenue ?? 0),
        }))
      : mockData.creditScore.cashFlow

  return {
    score: raw.score ?? 78,
    maxScore: 100,
    loanLimit: raw.loan_limit ?? 350000,
    basis: '90 days verified UPI transactions',
    steps,
    cashFlow,
  }
}

const AUDIT_ACTION_LABELS = {
  launch_offer: 'Offer Sent',
  draft_reorder: 'Reorder Draft',
  generate_credit_file: 'Credit Doc',
  whatsapp_send: 'WhatsApp Sent',
}

export function normalizeAuditLog(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return mockData.auditLog
  return rawList.map((row) => {
    let timeStr = row.timestamp || ''
    try {
      const dt = new Date(row.timestamp)
      if (!isNaN(dt.getTime())) {
        timeStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      }
    } catch {
      // keep raw
    }
    const status =
      row.status === 'done'
        ? 'success'
        : row.status === 'failed' || row.status === 'error'
        ? 'error'
        : 'pending'
    return {
      id: row.id,
      timestamp: timeStr,
      maskedId: row.masked_id || 'SYS-***-0000',
      action: AUDIT_ACTION_LABELS[row.action_type] || row.action_type,
      status,
      details: row.details || '',
    }
  })
}

// ─── API Functions ────────────────────────────────────────────────────────────

export const getTransactionSummary = () => api.get('/api/transactions/summary')
export const getHourlyRevenue = () => api.get('/api/transactions/hourly')
export const getInventoryAlerts = () => api.get('/api/inventory/alerts')
export const getInventory = () => api.get('/api/inventory')
export const getAgentActions = () => api.get('/api/agent/actions')
export const analyzeWithAgent = (payload = {}) => api.post('/api/agent/analyze', payload)
export const confirmAction = (data) => api.post('/api/agent/confirm', data)
export const dismissAction = (data) => api.post('/api/agent/dismiss', data)
export const launchCampaign = (data) => api.post('/api/campaigns/launch', data)
export const sendWhatsApp = (data) => api.post('/api/whatsapp/send', data)
export const getCreditScore = () => api.get('/api/credit/score')
export const getCreditPdfUrl = () => `${BASE_URL}/api/credit/pdf`
export const getAuditLog = () => api.get('/api/audit')
export const getMorningDigest = () => api.get('/api/digest')
export const askCopilot = (question) => api.post('/api/copilot/ask', { question })

export default api
