import { getSupabase } from './supabase-server'
import { logActivity } from './activity-log'
import { takeDeliveryId } from './whatsapp'

// ── S16 logging engines ──────────────────────────────────────────────────
// bot_messages: word-for-word bot conversation transcripts (60-day trim
// happens via the migration's prune_bot_messages(), fired from the hourly
// cron). bot_searches: one row per user search — the admin "demand radar".
// Both fail open: logging must never break or delay a bot reply.

export async function logBotMessage(
  phone: string,
  dir: 'in' | 'out',
  kind: string,
  body: string,
  /** WhatsApp message id + starting receipt state, when the send returned one. */
  delivery?: { wamid?: string; status?: 'sent' | 'delivered' | 'read' | 'failed' }
) {
  if (!phone) return
  const row: Record<string, unknown> = {
    phone,
    dir,
    kind: kind.slice(0, 20) || 'text',
    body: (body || '').slice(0, 3500),
  }
  // Every outbound send parks its wamid in the WhatsApp helper. Claim (and
  // always drain) the entry for this row so receipts light ticks for bot, cast
  // and cron messages too — not only replies typed by an admin. Draining even
  // when the caller passed its own id keeps a stale entry from being claimed
  // by a later message.
  const parked = dir === 'out' ? takeDeliveryId(phone, body) : undefined
  const wamid = delivery?.wamid || parked
  const status = delivery?.status || (wamid ? 'sent' : undefined)
  if (wamid) row.wamid = wamid
  if (status) row.delivery_status = status
  try {
    const { error } = await getSupabase().from('bot_messages').insert(row)
    // Migration 048 not applied yet: keep the transcript, drop the tick data.
    if (error && (row.wamid || row.delivery_status)) {
      delete row.wamid
      delete row.delivery_status
      await getSupabase().from('bot_messages').insert(row)
    }
  } catch {
    // best-effort
  }
}

export async function logBotSearch(phone: string, term: string, city: string | null) {
  try {
    await getSupabase().from('bot_searches').insert({
      phone: phone || '',
      term: (term || '').slice(0, 200),
      city: city || '',
    })
  } catch {
    // best-effort
  }
  // Mirror onto the admin's live feed: WhatsApp demand as it happens.
  logActivity({
    kind: 'search_whatsapp',
    channel: 'whatsapp',
    actor: phone ? `+${phone}` : 'WhatsApp user',
    summary: `searched \u201c${(term || '').slice(0, 80)}\u201d${city ? ` in ${city}` : ''}`,
    detail: { query: (term || '').slice(0, 200), city: city || '' },
  }).catch(() => {})
}

export async function pruneBotMessages() {
  try {
    await getSupabase().rpc('prune_bot_messages')
  } catch {
    // best-effort
  }
}

/** List of callers with transcript activity in the last N days (default 14). */
export async function transcriptCallers(days = 14): Promise<{ phone: string; last_at: string; messages: number }[]> {
  try {
    const since = new Date(Date.now() - days * 86400000).toISOString()
    const { data } = await getSupabase()
      .from('bot_messages')
      .select('phone, created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(2000)
    const byPhone = new Map<string, { last_at: string; messages: number }>()
    for (const row of data || []) {
      const cur = byPhone.get(row.phone)
      if (cur) cur.messages++
      else byPhone.set(row.phone, { last_at: row.created_at, messages: 1 })
    }
    return [...byPhone.entries()].map(([phone, v]) => ({ phone, ...v })).slice(0, 200)
  } catch {
    return []
  }
}

/** Word-for-word conversation for one caller, oldest first. */
export async function transcriptFor(phone: string, limit = 400) {
  try {
    const { data } = await getSupabase()
      .from('bot_messages')
      .select('dir, kind, body, created_at')
      .eq('phone', phone)
      .order('created_at', { ascending: false })
      .limit(limit)
    return (data || []).reverse()
  } catch {
    return []
  }
}
