import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'
import { deleteBotSetting, deleteBotSettingsWithPrefix, setBotSetting } from '@/lib/bot-settings'
import { clearAiQuotaMarker, getAiBudgetStatus, resetAiBudgetCache } from '@/lib/ai-budget'
import { digitsOnly } from '@/lib/phone'

/**
 * The bot limits media recognition per phone (30 an hour) and throttles its AI
 * notice per phone (once per six hours), both as bot_settings rows. These
 * helpers mirror the bot's own key shapes so a reset from the webapp clears
 * exactly what the bot reads.
 */
const BOT_MEDIA_LIMIT = 30
const BOT_MEDIA_WINDOW_HOURS = 1

function normalizeBotPhone(phone: string): string {
  const digits = digitsOnly(phone)
  if (!digits) return ''
  if (digits.startsWith('263')) return digits
  if (digits.startsWith('0')) return `263${digits.slice(1)}`
  if (digits.length === 9) return `263${digits}`
  return digits
}

function mediaRateKeys(phone: string): string[] {
  const keys = new Set<string>()
  const digits = digitsOnly(phone)
  const norm = normalizeBotPhone(phone)
  if (norm) keys.add(`media_rate:${norm}`)
  if (digits) keys.add(`media_rate:${digits}`)
  if (norm.startsWith('263')) keys.add(`media_rate:0${norm.slice(3)}`)
  return [...keys]
}

function aiNoticeKeys(phone: string): string[] {
  const keys = new Set<string>()
  const digits = digitsOnly(phone)
  const norm = normalizeBotPhone(phone)
  if (digits) keys.add(`ai_notice:${digits}`)
  if (norm) keys.add(`ai_notice:${norm}`)
  return [...keys]
}

async function countKeys(prefix: string): Promise<number> {
  const { count } = await getSupabase()
    .from('bot_settings')
    .select('key', { count: 'exact', head: true })
    .like('key', `${prefix}%`)
  return count || 0
}

/** Contacts whose media window is currently full, not every phone that has ever
 *  sent a photo (the bot keeps the row after the window drains). */
async function countContactRateLimits(): Promise<number> {
  const { data } = await getSupabase()
    .from('bot_settings')
    .select('value')
    .like('key', 'media_rate:%')
    .limit(1000)
  const now = Date.now()
  return ((data || []) as { value: string | null }[]).filter(row => {
    try {
      const hits = JSON.parse(row.value || '[]')
      if (!Array.isArray(hits)) return false
      const active = hits.filter((t: unknown) => typeof t === 'number' && now - (t as number) < BOT_MEDIA_WINDOW_HOURS * 3_600_000)
      return active.length >= BOT_MEDIA_LIMIT
    } catch {
      return false
    }
  }).length
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const [budget, mediaRateLimits, aiNotices] = await Promise.all([
      getAiBudgetStatus(),
      countContactRateLimits(),
      countKeys('ai_notice:'),
    ])

    return NextResponse.json({
      quota_until: budget.quota_until,
      budget: {
        allowed: budget.allowed,
        spent: budget.spent,
        limit: budget.limit,
        resets_at: budget.resets_at,
      },
      media_rate_limits: mediaRateLimits,
      ai_notices: aiNotices,
      media_limit_per_hour: BOT_MEDIA_LIMIT,
      media_window_hours: BOT_MEDIA_WINDOW_HOURS,
    })
  } catch {
    return NextResponse.json({ error: 'Could not read AI limits' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  let body: Record<string, unknown> = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const action = String(body.action || '')

  // Everyone: drop the shared provider-quota lock plus every per-contact rate
  // limit and AI-notice throttle. Spend history is untouched.
  if (action === 'reset_all') {
    try {
      const [mediaKeys, noticeKeys, quotaCleared] = await Promise.all([
        deleteBotSettingsWithPrefix('media_rate:'),
        deleteBotSettingsWithPrefix('ai_notice:'),
        clearAiQuotaMarker(),
      ])
      resetAiBudgetCache()
      return NextResponse.json({
        ok: true,
        quota_cleared: quotaCleared,
        cleared: {
          media_rate_limits: mediaKeys.length,
          ai_notices: noticeKeys.length,
        },
      })
    } catch {
      return NextResponse.json({ error: 'Could not reset AI limits' }, { status: 500 })
    }
  }

  // One contact: clear their media rate limit and AI-notice throttle so their
  // next photo or voice note is read again straight away.
  if (action === 'reset_user') {
    const phone = String(body.phone || '')
    const digits = digitsOnly(phone)
    if (!digits) return NextResponse.json({ error: 'phone is required' }, { status: 400 })

    try {
      const rateKeys = mediaRateKeys(phone)
      // The bot's own reset writes an empty window rather than deleting the
      // row, so do the same and keep the key shape identical.
      await Promise.all(rateKeys.map(key => setBotSetting(key, '[]')))
      await Promise.all(aiNoticeKeys(phone).map(key => deleteBotSetting(key)))
      return NextResponse.json({ ok: true, phone: digits, rate_keys: rateKeys })
    } catch {
      return NextResponse.json({ error: 'Could not reset this contact’s rate limit' }, { status: 500 })
    }
  }

  return NextResponse.json({ error: 'action must be "reset_all" or "reset_user"' }, { status: 400 })
}
