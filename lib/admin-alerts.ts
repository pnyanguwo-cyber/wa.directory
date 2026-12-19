import { getBotSetting, setBotSetting } from './bot-settings'
import { digitsOnly } from './phone'

// One switch for every automatic WhatsApp message sent to admin numbers
// (verification notices, new-business alerts, forwarding copies and so on).
// Off = nothing is sent to admin numbers, which keeps the monthly free Meta
// service messages for customers. The bot reads the same key from bot_settings.

export const ADMIN_ALERTS_KEY = 'admin_whatsapp_alerts_enabled'

export async function adminAlertsEnabled(): Promise<boolean> {
  try {
    const raw = (await getBotSetting(ADMIN_ALERTS_KEY)).trim().toLowerCase()
    return raw !== 'off'
  } catch {
    return true
  }
}

export async function setAdminAlertsEnabled(enabled: boolean): Promise<boolean> {
  resetAdminAlertsCache()
  return setBotSetting(ADMIN_ALERTS_KEY, enabled ? 'on' : 'off')
}

type Gate = { at: number; enabled: boolean; admins: Set<string> }
let cache: Gate | null = null
const CACHE_TTL_MS = 10_000

export function resetAdminAlertsCache() {
  cache = null
}

async function loadGate(): Promise<Gate> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache
  const env = (process.env.ADMIN_WHATSAPP || '')
    .split(',')
    .map(p => digitsOnly(p.trim()))
    .filter(Boolean)
  let extra: string[] = []
  try {
    const raw = await getBotSetting('admin_allowlist')
    const parsed = raw ? JSON.parse(raw) : []
    if (Array.isArray(parsed)) {
      extra = parsed.map((x: unknown) => digitsOnly(String(x))).filter(Boolean)
    }
  } catch {
    extra = []
  }
  const gate: Gate = {
    at: Date.now(),
    enabled: await adminAlertsEnabled(),
    admins: new Set([...env, ...extra]),
  }
  cache = gate
  return gate
}

/** True when this send must be skipped because the switch is off and the
 * recipient is an admin number. Never throws. */
export async function isAdminSendBlocked(to: string): Promise<boolean> {
  try {
    const digits = digitsOnly(to)
    if (!digits) return false
    const gate = await loadGate()
    if (gate.enabled) return false
    return gate.admins.has(digits)
  } catch {
    return false
  }
}
