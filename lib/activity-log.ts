import { getSupabase } from './supabase-server'

// ── Live activity feed ────────────────────────────────────────────────────
// One insert per notable thing a visitor, buyer, owner or admin does, read
// back by /api/admin/activity and streamed into the floating feed. Logging is
// best-effort: it must never break or slow the action that produced it, so
// every failure is swallowed. Callers should not `await` this on a hot page
// unless the request would otherwise end immediately.

export type ActivityKind =
  | 'site_view'
  | 'profile_view'
  | 'search_web'
  | 'search_whatsapp'
  | 'click_whatsapp'
  | 'click_call'
  | 'click_website'
  | 'click_my_site'
  | 'click_catalog'
  | 'click_directions'
  | 'click_social'
  | 'review'
  | 'qr_scan'
  | 'share'
  | 'chat_open'
  | 'bot_message'
  | 'portal_login'
  | 'portal_signup'
  | 'admin_login'
  | 'site_change'
  | 'listing_change'
  | 'payment'
  | 'error'
  | 'failed_login'

export type ActivityChannel = 'web' | 'whatsapp' | 'portal' | 'admin' | 'system'

export interface ActivityEntry {
  kind: ActivityKind
  summary: string
  channel?: ActivityChannel
  actor?: string
  businessId?: string | null
  businessName?: string | null
  detail?: Record<string, unknown>
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function clip(value: string | null | undefined, max: number): string {
  return String(value || '').trim().slice(0, max)
}

export async function logActivity(entry: ActivityEntry): Promise<void> {
  try {
    const businessId = entry.businessId && UUID_RE.test(entry.businessId) ? entry.businessId : null
    await getSupabase()
      .from('activity_events')
      .insert({
        kind: entry.kind,
        channel: entry.channel || '',
        actor: clip(entry.actor, 80),
        business_id: businessId,
        business_name: clip(entry.businessName, 160),
        summary: clip(entry.summary, 300) || entry.kind,
        detail: entry.detail || null,
      })
  } catch {
    // The feed is a convenience, not a source of truth. Never surface failures.
  }
}

/** Keep the stream short: the feed only ever shows the last hour or so. */
export async function pruneActivity(days = 365): Promise<number> {
  try {
    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString()
    const { count } = await getSupabase()
      .from('activity_events')
      .delete({ count: 'exact' })
      .lt('created_at', cutoff)
    return count || 0
  } catch {
    return 0
  }
}
