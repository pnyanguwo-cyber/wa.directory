import { getBotSetting, setBotSetting } from './bot-settings'
import { adminNumbers } from './casts'
import { sendWhatsAppMessage } from './whatsapp'
import { logActivity } from './activity-log'
import { digitsOnly } from './phone'
import { SUPPLIER_ORDER_TEMPLATE } from './orders'

// ── Order-alert template health ───────────────────────────────────────────
// Every supplier order alert goes through one Meta Utility template. When Meta
// refuses that template (name changed, language mismatch, parameter count,
// paused template), shops silently stop hearing about orders — the failure
// used to live only in the server log.
//
// So each send outcome is recorded here, and a refusal flags the admins
// automatically: one WhatsApp alert to every admin number plus one `error`
// row in the activity feed. Refusals are throttled so a broken template does
// not page anyone more than once per window.
//
// State is a single bot_settings JSON value, so there is no migration. All of
// this is best-effort: a health-tracking failure must never affect the order.

export const HEALTH_KEY = 'order_alert_health'
const FLAG_WINDOW_MS = 6 * 3600_000
const MAX_ERROR_LENGTH = 300

export interface OrderAlertHealth {
  template: string
  // ok — the last template send was accepted; failed — the last was refused.
  status: 'unknown' | 'ok' | 'failed'
  lastOkAt: string | null
  lastFailAt: string | null
  lastError: string
  lastErrorCode: number | null
  lastTo: string
  // Last time the admins were alerted about a refusal, and how often overall.
  flaggedAt: string | null
  flaggedCount: number
}

const EMPTY: OrderAlertHealth = {
  template: SUPPLIER_ORDER_TEMPLATE,
  status: 'unknown',
  lastOkAt: null,
  lastFailAt: null,
  lastError: '',
  lastErrorCode: null,
  lastTo: '',
  flaggedAt: null,
  flaggedCount: 0,
}

function parse(raw: string): OrderAlertHealth {
  if (!raw) return { ...EMPTY }
  try {
    const value = JSON.parse(raw) as Partial<OrderAlertHealth>
    return {
      ...EMPTY,
      ...value,
      status: value.status === 'ok' || value.status === 'failed' ? value.status : 'unknown',
      lastErrorCode: Number.isFinite(Number(value.lastErrorCode)) ? Number(value.lastErrorCode) : null,
      flaggedCount: Number(value.flaggedCount) || 0,
    }
  } catch {
    return { ...EMPTY }
  }
}

async function readHealth(): Promise<OrderAlertHealth> {
  return parse(await getBotSetting(HEALTH_KEY))
}

/** What the admin Settings card shows. Never throws. */
export async function orderAlertHealth(): Promise<OrderAlertHealth> {
  try {
    // The template name can change in code; the stored copy is only history.
    return { ...(await readHealth()), template: SUPPLIER_ORDER_TEMPLATE }
  } catch {
    return { ...EMPTY }
  }
}

function errorText(errorTitle?: string, errorCode?: number): string {
  const title = String(errorTitle || '').trim()
  if (title) return (errorCode ? `${title} (code ${errorCode})` : title).slice(0, MAX_ERROR_LENGTH)
  if (errorCode) return `Meta returned error code ${errorCode}.`
  return 'The send failed before Meta answered — check WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN.'
}

/**
 * Record one order-alert template send and flag the admins on a refusal.
 * `shopName` is only used in the alert copy.
 */
export async function recordOrderAlertResult(params: {
  ok: boolean
  to: string
  shopName?: string
  errorTitle?: string
  errorCode?: number
}): Promise<OrderAlertHealth> {
  const now = new Date().toISOString()
  let state: OrderAlertHealth
  try {
    state = await readHealth()
  } catch {
    return { ...EMPTY }
  }

  const to = digitsOnly(params.to).slice(0, 20)

  if (params.ok) {
    state.status = 'ok'
    state.lastOkAt = now
    state.lastTo = to
    await setBotSetting(HEALTH_KEY, JSON.stringify(state))
    return state
  }

  state.status = 'failed'
  state.lastFailAt = now
  state.lastTo = to
  state.lastError = errorText(params.errorTitle, params.errorCode)
  state.lastErrorCode = params.errorCode ?? null

  // One alert per window: a template that stays broken would otherwise ping
  // every admin on every order.
  const lastFlag = state.flaggedAt ? Date.parse(state.flaggedAt) : 0
  const flag = !lastFlag || !Number.isFinite(lastFlag) || Date.now() - lastFlag > FLAG_WINDOW_MS
  if (flag) {
    state.flaggedAt = now
    state.flaggedCount += 1
  }

  await setBotSetting(HEALTH_KEY, JSON.stringify(state))
  if (flag) await flagAdmins(state, params.shopName || '')
  return state
}

async function flagAdmins(state: OrderAlertHealth, shopName: string): Promise<void> {
  const lines = [
    '⚠️ *Order alert template refused*',
    '',
    `Meta refused “New order on WA Directory” (${state.template})${shopName ? ` for ${shopName}` : ''}:`,
    state.lastError,
    '',
    'Orders are still filed, but shops get no alert until this is fixed.',
    'Admin → Settings → 🧪 order alert → send a test to your own number.',
  ]
  const text = lines.join('\n')

  try {
    const numbers = await adminNumbers()
    for (const number of numbers) {
      try {
        await sendWhatsAppMessage(number, text)
      } catch {
        // A closed 24h window must not stop the activity-feed flag below.
      }
    }
  } catch {
    // No admin list available; the feed entry is still raised.
  }

  await logActivity({
    kind: 'error',
    channel: 'system',
    actor: 'order alert',
    businessName: shopName || null,
    summary: `Supplier order alert refused by Meta — ${state.lastError}`.slice(0, 300),
    detail: {
      template: state.template,
      error: state.lastError,
      errorCode: state.lastErrorCode,
      to: state.lastTo,
      flaggedAt: state.flaggedAt,
    },
  })
}
