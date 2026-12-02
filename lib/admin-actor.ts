import { cookies } from 'next/headers'
import { getBotSetting } from './bot-settings'
import { digitsOnly } from './phone'

// Who is using the dashboard.
//
// The portal has one shared password, so until now every verification was
// recorded as actor "dashboard" with no name — which is why nobody can say who
// approved a given listing. There are no portal accounts to lean on, so the
// identity that already exists is the WhatsApp admin allowlist. The header
// picker stores the chosen number in this cookie and every server action that
// writes a trail row stamps it, giving "who did what and when".

const COOKIE = 'admin_actor'

/** The super admin: the owner line that always has full control. */
export const SUPER_ADMIN = '263773791864'

export interface AdminOperator {
  phone: string
  name: string
  superAdmin: boolean
  /** Explicitly appointed by the super admin — never auto-assigned. */
  agent: boolean
}

/**
 * The number the current request acts as. Read straight from the cookie so
 * routes and helpers deep in a call stack (verify → recordVerification) all
 * stamp the same value without threading a parameter everywhere.
 */
export function actingAdminPhone(): string {
  try {
    return digitsOnly(cookies().get(COOKIE)?.value || '')
  } catch {
    // Outside a request scope (cron, payment result) there is no cookie.
    return ''
  }
}

/** The allowlist the bot already uses, with optional display names. */
export async function adminOperators(): Promise<AdminOperator[]> {
  const root = digitsOnly(process.env.ADMIN_WHATSAPP || '')
  let extras: string[] = []
  try {
    const parsed = JSON.parse((await getBotSetting('admin_allowlist')) || '[]')
    if (Array.isArray(parsed)) extras = parsed.map(x => digitsOnly(String(x))).filter(Boolean)
  } catch {
    extras = []
  }
  let names: Record<string, string> = {}
  try {
    const parsed = JSON.parse((await getBotSetting('admin_names')) || '{}')
    if (parsed && typeof parsed === 'object') {
      names = Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [digitsOnly(k), String(v)])
      )
    }
  } catch {
    names = {}
  }
  const superAdmin = digitsOnly(
    process.env.SUPER_ADMIN_WHATSAPP || (await getBotSetting('super_admin')) || SUPER_ADMIN
  )
  let agents: string[] = []
  try {
    const parsed = JSON.parse((await getBotSetting('agent_allowlist')) || '[]')
    if (Array.isArray(parsed)) agents = parsed.map(x => digitsOnly(String(x))).filter(Boolean)
  } catch {
    agents = []
  }
  const phones = [...new Set([superAdmin, root, ...extras].filter(Boolean))]
  return phones.map(phone => ({
    phone,
    name: names[phone] || (phone === superAdmin ? 'Super admin' : ''),
    superAdmin: phone === superAdmin,
    // Agent status is only ever set by an explicit allowlist entry — never
    // inferred from "not the super admin".
    agent: agents.includes(phone),
  }))
}

/** True when the acting admin is the super admin (or nobody has picked yet). */
export async function actingIsSuperAdmin(): Promise<boolean> {
  const phone = actingAdminPhone()
  if (!phone) return true
  const operators = await adminOperators()
  const superAdmin = operators.find(o => o.superAdmin)?.phone
  return !superAdmin || phone === superAdmin
}

export { COOKIE as ADMIN_ACTOR_COOKIE }
