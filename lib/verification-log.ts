import { getSupabase } from './supabase-server'
import { actingAdminPhone } from './admin-actor'
import { digitsOnly } from './phone'

// Append-only verification trail: one row per approval, rejection, unverify or
// activation, including the number we notified, the exact text, and whether
// that message was accepted by Meta and actually delivered. Best-effort — a
// logging failure must never block or undo a verification the admin already
// performed.

export type VerificationAction =
  | 'approved'
  | 'trial_activated'
  | 'paid_activated'
  | 'unverified'
  | 'rejected'

/** Who performed the action — there are no named admin accounts. */
export type VerificationActor = 'dashboard' | 'bot' | 'payment' | 'system'

/**
 * accepted — Meta took the send (no receipt yet)
 * delivered / read — the receipt says the phone got it
 * failed — refused at send time, or a receipt reported the failure
 * unknown — nothing was sent, or the row predates this tracking
 */
export type DeliveryStatus = 'unknown' | 'accepted' | 'delivered' | 'read' | 'failed'

export interface VerificationNotify {
  /** How the owner was told: free-form text, an approved template, or nothing. */
  channel?: 'text' | 'template' | 'none' | 'unknown'
  /** True when Meta accepted the send. Not a delivery receipt. */
  ok?: boolean
  /** Number actually messaged (digits or +digits). */
  to?: string | null
  /** Exactly what was sent, so it can be copied out of the portal later. */
  body?: string | null
  error?: string | null
}

export interface VerificationEntry {
  businessId?: string | null
  businessName: string
  phone?: string | null
  action: VerificationAction
  actor?: VerificationActor
  actorPhone?: string | null
  reason?: string | null
  notify?: VerificationNotify
  trialExpiresAt?: string | null
}

export async function recordVerification(entry: VerificationEntry): Promise<void> {
  try {
    const notify = entry.notify || {}
    const sent = notify.channel === 'text' || notify.channel === 'template'
    // The acting dashboard admin, when one is picked in the portal header.
    // Bot and payment actors carry their own identity.
    const actorPhone =
      entry.actorPhone ||
      (entry.actor && entry.actor !== 'dashboard' ? '' : actingAdminPhone())
    await getSupabase().from('verification_log').insert({
      business_id: entry.businessId || null,
      business_name: (entry.businessName || '').slice(0, 200),
      phone: digitsOnly(entry.phone || '').slice(0, 40),
      action: entry.action,
      actor: entry.actor || 'system',
      actor_phone: digitsOnly(actorPhone).slice(0, 40),
      reason: (entry.reason || '').slice(0, 1000),
      notify_channel: notify.channel || 'none',
      notify_ok: notify.ok === true,
      notify_to: digitsOnly(notify.to || '').slice(0, 40),
      notify_body: (notify.body || '').slice(0, 3500),
      notify_error: (notify.error || '').slice(0, 1000),
      delivery_status: !sent ? 'unknown' : notify.ok === true ? 'accepted' : 'failed',
      delivery_error: sent && notify.ok !== true ? (notify.error || 'Send failed').slice(0, 1000) : '',
      trial_expires_at: entry.trialExpiresAt || null,
    })
  } catch (e) {
    console.error('[verification-log] could not record:', e)
  }
}

export interface DeliveryTarget {
  id: number
  businessId: string | null
  businessName: string
  phone: string
  action: string
  body: string
}

/**
 * Apply a Meta delivery receipt to the message it is about.
 *
 * Receipts arrive with the recipient's number (and a wamid we cannot map
 * without changing the shared send helper), so the newest not-yet-final row
 * for that number is the message in question. Only recent rows are considered
 * so a late receipt can never rewrite an old verification.
 */
export async function markDelivery(
  to: string,
  status: DeliveryStatus,
  error = ''
): Promise<DeliveryTarget | null> {
  const digits = digitsOnly(to)
  if (!digits || status === 'unknown' || status === 'accepted') return null
  try {
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { data } = await getSupabase()
      .from('verification_log')
      .select('id, business_id, business_name, phone, action, notify_body, delivery_status')
      .eq('notify_to', digits)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(5)
    const row = (data || []).find(
      r => r.delivery_status !== 'delivered' && r.delivery_status !== 'read'
    ) as
      | {
          id: number
          business_id: string | null
          business_name: string
          phone: string
          action: string
          notify_body: string
        }
      | undefined
    if (!row) return null
    await getSupabase()
      .from('verification_log')
      .update({
        delivery_status: status,
        delivery_at: new Date().toISOString(),
        delivery_error: (error || '').slice(0, 1000),
      })
      .eq('id', row.id)
    return {
      id: row.id,
      businessId: row.business_id,
      businessName: row.business_name,
      phone: row.phone,
      action: row.action,
      body: row.notify_body || '',
    }
  } catch (e) {
    console.error('[verification-log] could not apply delivery receipt:', e)
    return null
  }
}

/** Verification messages the owner never received (send failed or receipt). */
export async function undeliveredCount(): Promise<number> {
  try {
    const { count, error } = await getSupabase()
      .from('verification_log')
      .select('id', { count: 'exact', head: true })
      .eq('delivery_status', 'failed')
    if (error) return 0
    return count || 0
  } catch {
    return 0
  }
}

export interface AdminActionEntry {
  action: string
  actor?: VerificationActor
  actorPhone?: string | null
  channel?: 'portal' | 'whatsapp'
  businessId?: string | null
  businessName?: string
  detail?: string
}

/**
 * Non-decision admin activity (listing edits, chat holds, replies). Kept apart
 * from verification_log so the verification trail stays about listings going
 * live and quiet, but shown in the same portal screen.
 */
export async function logAdminAction(entry: AdminActionEntry): Promise<void> {
  try {
    const actor = entry.actor || 'dashboard'
    await getSupabase().from('admin_audit_log').insert({
      actor,
      actor_phone: digitsOnly(entry.actorPhone || (actor === 'dashboard' ? actingAdminPhone() : '')).slice(0, 40),
      channel: entry.channel || (actor === 'bot' ? 'whatsapp' : 'portal'),
      action: entry.action,
      business_id: entry.businessId || null,
      business_name: (entry.businessName || '').slice(0, 200),
      detail: (entry.detail || '').slice(0, 2000),
    })
  } catch (e) {
    console.error('[admin-audit] could not record:', e)
  }
}
