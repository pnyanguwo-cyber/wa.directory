import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { sendWhatsAppMessage, sendInteractiveButtons } from '@/lib/whatsapp'
import { CEREMONY_IDLE_HOURS, listNeedQuotes, fmtHarare } from '@/lib/needs'
import { logBotMessage, pruneBotMessages } from '@/lib/bot-log'
import { sweepStaleOrders } from '@/lib/orders'
import { releaseDueCasts } from '@/lib/casts'
import { pruneActivity } from '@/lib/activity-log'
import { adminOperators } from '@/lib/admin-actor'
import { getBotSetting } from '@/lib/bot-settings'
import { SITE_URL } from '@/lib/site-url'
import { formatPhone } from '@/lib/chat'

function authorized(request: Request): boolean {
  if (request.headers.get('x-vercel-cron') === '1') return true
  const secret = process.env.CRON_SECRET
  return !!secret && request.headers.get('authorization') === `Bearer ${secret}`
}

interface TraceRow {
  id: number
  rq_id: string
  buyer_phone: string
  item: string
  qty?: string
  status: string
  closed_by?: string | null
  winner_quote_id?: number | null
  trace: { k?: string }[]
}

async function tracePush(supabase: ReturnType<typeof getSupabase>, id: number, trace: { k?: string }[], kind: string) {
  const next = [...(Array.isArray(trace) ? trace : []), { t: new Date().toISOString(), k: kind }]
  await supabase.from('work_needs').update({ trace: next }).eq('id', id)
}

const WINDOW_WARN_PREFIX = 'wa_window_warn:'
const DEFAULT_WINDOW_WARN_LEAD = 3

async function windowWarnConfig(): Promise<{ enabled: boolean; leadHours: number }> {
  const [enabledRaw, leadRaw] = await Promise.all([
    getBotSetting('wa_window_warn_enabled'),
    getBotSetting('wa_window_warn_lead_hours'),
  ])
  const lead = Math.round(Number(leadRaw))
  return {
    enabled: (enabledRaw || 'on').trim() !== 'off',
    leadHours:
      Number.isFinite(lead) && lead >= 1 && lead <= 12 ? lead : DEFAULT_WINDOW_WARN_LEAD,
  }
}

/**
 * Nudge admins before the 24h WhatsApp reply window closes. The lead time is
 * configurable in Admin → Settings. The marker stores the customer message's
 * timestamp, which both de-duplicates the hourly runs and re-arms on the next
 * inbound.
 */
async function warnClosingReplyWindows(
  supabase: ReturnType<typeof getSupabase>
): Promise<number> {
  const { enabled, leadHours } = await windowWarnConfig()
  if (!enabled) return 0
  const now = Date.now()
  const inboundStart = new Date(now - 24 * 3600_000).toISOString()
  const inboundEnd = new Date(now - (24 - leadHours) * 3600_000).toISOString()
  const operations = await adminOperators()
  const admins = [...new Set(operations.map(o => o.phone).filter(Boolean))]
  if (!admins.length) return 0

  const [inboundRes, marksRes] = await Promise.all([
    supabase
      .from('bot_messages')
      .select('phone, body, created_at')
      .eq('dir', 'in')
      .gte('created_at', inboundStart)
      .lt('created_at', inboundEnd)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('bot_settings')
      .select('key, value')
      .like('key', `${WINDOW_WARN_PREFIX}%`),
  ])

  const digitise = (value: string) => String(value || '').replace(/\D/g, '')
  const lastIn = new Map<string, { at: string; body: string }>()
  for (const row of inboundRes.data || []) {
    const digits = digitise(row.phone)
    if (!digits || lastIn.has(digits)) continue
    lastIn.set(digits, { at: row.created_at, body: row.body || '' })
  }
  const marks = new Map<string, string>()
  for (const row of marksRes.data || []) {
    marks.set(row.key, row.value)
  }

  let warned = 0
  for (const [digits, last] of lastIn) {
    if (warned >= 20) break
    if (admins.includes(digits)) continue
    const key = `${WINDOW_WARN_PREFIX}${digits}`
    if (marks.get(key) === last.at) continue

    const hours = Math.max(1, Math.round((now - Date.parse(last.at)) / 3600_000))
    const remaining = Math.max(1, 24 - hours)
    const preview = last.body
      .replace(/\s+/g, ' ')
      .replace(/\[.*?\]|↳ rows:|→ https?:\/\/\S+/g, '')
      .trim()
      .slice(0, 140)
    const body = [
      '⏳ *24h reply window closing soon*',
      '',
      `${formatPhone(digits)} last messaged ~${hours}h ago — about ${remaining}h left to reply freely.`,
      preview ? `“${preview}”` : '',
      '',
      'After the window closes you can only send an approved template.',
      `Open the admin chat: ${SITE_URL}/admin`,
    ]
      .filter(Boolean)
      .join('\n')

    let sent = false
    for (const admin of admins) {
      sent = (await sendWhatsAppMessage(admin, body)) || sent
    }
    if (!sent) continue
    await supabase
      .from('bot_settings')
      .upsert({ key, value: last.at, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    warned++
  }
  return warned
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ status: 'unauthorized' }, { status: 403 })
  }

  const supabase = getSupabase()
  const idleCutoff = new Date(Date.now() - CEREMONY_IDLE_HOURS * 3600000).toISOString()
  const windowStart = new Date(Date.now() - (CEREMONY_IDLE_HOURS + 2) * 3600000).toISOString()
  const windowEnd = new Date(Date.now() - CEREMONY_IDLE_HOURS * 3600000).toISOString()

  let ceremonies = 0
  let dealAsks = 0

  // ── Closing ceremony: open needs silent for 22h ────────────────────────
  try {
    const { data: idleNeeds } = await supabase
      .from('work_needs')
      .select('id, rq_id, buyer_phone, item, qty, status, closed_by, winner_quote_id, trace, updated_at')
      .eq('status', 'open')
      .is('ceremony_sent_at', null)
      .lt('updated_at', idleCutoff)
      .limit(50)

    for (const n of (idleNeeds as TraceRow[]) || []) {
      const quotes = await listNeedQuotes(n.id, 5)
      const quoteLines = quotes.map(q => `${q.supplier_name || 'supplier'}${q.price ? ` · ${q.price}` : ''}`)
      const body = [
        `⏳ This thread goes quiet soon — *${n.rq_id}* (${[n.qty, n.item].filter(Boolean).join(' ')}).`,
        '',
        quotes.length > 0 ? `Quotes received: ${quotes.length}` : 'No quotes came in.',
        'Sorted? Great — nothing to do, save any contact you still need.',
        `Still looking? Answer below and it stays live:`,
      ].join('\n')
      await sendInteractiveButtons(n.buyer_phone, body, [
        { id: `nd_no_${n.rq_id}`, title: 'Still looking' },
        { id: `nd_yes_${n.rq_id}`, title: '✅ Sorted' },
      ])
      logBotMessage(n.buyer_phone, 'out', 'buttons', body).catch(() => {})
      await supabase.from('work_needs').update({
        ceremony_sent_at: new Date().toISOString(),
        status: 'closed',
        closed_by: 'auto',
      }).eq('id', n.id)
      await tracePush(supabase, n.id, n.trace, 'ceremony')
      ceremonies++
    }
  } catch (err) {
    console.error('[cron-hourly] ceremony failed:', err)
  }

  // ── Deal-ask follow-up: closed threads, asked at most once ─────────────
  try {
    const { data: closedNeeds } = await supabase
      .from('work_needs')
      .select('id, rq_id, buyer_phone, item, status, closed_by, trace, updated_at')
      .eq('status', 'closed')
      .gte('updated_at', windowStart)
      .lt('updated_at', windowEnd)
      .limit(50)

    for (const n of (closedNeeds as TraceRow[]) || []) {
      if ((Array.isArray(n.trace) ? n.trace : []).some(e => e?.k === 'deal_ask')) continue
      const body = [
        `🤝 Did the deal happen for *${n.rq_id}* (${[n.qty, n.item].filter(Boolean).join(' ')})?`,
      ].join('\n')
      await sendInteractiveButtons(n.buyer_phone, body, [
        { id: `nd_yes_${n.rq_id}`, title: '✅ Yes, sorted' },
        { id: `nd_no_${n.rq_id}`, title: 'Still open' },
      ])
      logBotMessage(n.buyer_phone, 'out', 'buttons', body).catch(() => {})
      await tracePush(supabase, n.id, n.trace, 'deal_ask')
      dealAsks++
    }
  } catch (err) {
    console.error('[cron-hourly] deal-ask failed:', err)
  }

  // ── Reply window closing in ~3h ───────────────────────────────────────
  // WhatsApp only allows a free-form reply within 24h of the customer's last
  // message. Warn the admins while there is still time to answer.
  let windowWarnings = 0
  try {
    windowWarnings = await warnClosingReplyWindows(supabase)
  } catch (err) {
    console.error('[cron-hourly] reply-window warnings failed:', err)
  }

  // ── Typed-order TTL: stale open/sent rows close at 24h ────────────────
  let ordersSwept = 0
  try {
    ordersSwept = await sweepStaleOrders()
  } catch (err) {
    console.error('[cron-hourly] order sweep failed:', err)
  }

  // ── Casts: release scheduled + continue in-flight (100 per run) ───────
  let castsAdvanced = 0
  try {
    castsAdvanced = await releaseDueCasts()
  } catch (err) {
    console.error('[cron-hourly] cast release failed:', err)
  }

  // ── Transcript hygiene (60-day trim) ───────────────────────────────────
  await pruneBotMessages()
  // The activity feed is an "is it alive right now" view, not an archive.
  const activityPruned = await pruneActivity()

  return NextResponse.json({
    status: 'ok',
    at: fmtHarare(new Date().toISOString(), true),
    ceremonies,
    dealAsks,
    windowWarnings,
    ordersSwept,
    castsAdvanced,
    activityPruned,
  })
}
