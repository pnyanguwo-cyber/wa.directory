import { adminOperators, actingAdminPhone } from './admin-actor'
import { digitsOnly } from './phone'

// Who registered a listing.
//
// The dashboard has one shared password but an "Acting as" picker backed by
// the admin allowlist. That number is the only reliable identity we have, so
// every business created from the dashboard is stamped with it. Rows written
// before this existed simply have no attribution.

export type AddedVia = 'self' | 'admin' | 'bot' | 'import'

export interface Attribution {
  phone: string
  name: string
  via: AddedVia
}

/**
 * Attribution for the person making this request. Returns an empty phone when
 * nobody picked an operator — callers should still record `via` so the row is
 * distinguishable from a genuine self-registration.
 */
export async function currentAttribution(via: AddedVia = 'admin'): Promise<Attribution> {
  const phone = digitsOnly(actingAdminPhone())
  if (!phone) return { phone: '', name: '', via }
  try {
    const operators = await adminOperators()
    const operator = operators.find(o => o.phone === phone)
    return { phone, name: operator?.name || '', via }
  } catch {
    return { phone, name: '', via }
  }
}

/** Display label for a member with no saved name. */
export function memberLabel(phone: string, name?: string): string {
  if (name && name.trim()) return name.trim()
  if (!phone) return 'Unattributed'
  return `+${phone}`
}
