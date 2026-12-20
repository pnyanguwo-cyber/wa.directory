import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { adminGuard, verifyAdminPassword } from '@/lib/admin-auth'
import { prioritySwitchState, setPrioritySwitch } from '@/lib/needs'
import { getBotSetting, setBotSetting } from '@/lib/bot-settings'
import { digitsOnly } from '@/lib/phone'
import { getLaunchAt, getCountAt, setLaunchAt, setCountAt } from '@/lib/launch'
import { getRegistrationRouting, setRegistrationRouting } from '@/lib/registration-routing'
import { getPricing, setPricing, setPricingEnabled } from '@/lib/pricing'
import { adminAlertsEnabled, setAdminAlertsEnabled } from '@/lib/admin-alerts'
import { autoSiteOnRegistrationEnabled, setAutoSiteOnRegistration } from '@/lib/auto-site'

const MAX_ADMINS = 20

// Default AI feature controls
const DEFAULT_FEATURE_CONTROLS = {
  registration_draft: { enabled: true, daily_limit_per_biz: 10 },
  listing_draft: { enabled: true, daily_limit_per_biz: 20 },
  search_expansion: { enabled: true, daily_limit_per_biz: 50 },
  seo_blurb: { enabled: true, daily_limit_per_biz: 5 },
  intent_classification: { enabled: true, daily_limit_per_biz: 100 },
  vision_analysis: { enabled: true, daily_limit_per_biz: 10 },
}

// Default usage limits by tier
const DEFAULT_USAGE_LIMITS = {
  free: { daily_requests: 20, daily_tokens: 50000, monthly_tokens: 500000 },
  premium: { daily_requests: 200, daily_tokens: 500000, monthly_tokens: 5000000 },
  admin: { daily_requests: 1000, daily_tokens: 2000000, monthly_tokens: 20000000 },
}

// Default model config
const DEFAULT_MODEL_CONFIG = {
  default_model: 'gemini-3.8-flash',
  fallback_model: 'gemini-3.5-flash-lite',
  allowed_models: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
}

// Default quota alerts
const DEFAULT_QUOTA_ALERTS = {
  warning_threshold_pct: 80,
  critical_threshold_pct: 95,
  notified_at: null,
}

async function readAllowlist(): Promise<string[]> {
  const raw = await getBotSetting('admin_allowlist')
  try {
    const parsed = JSON.parse(raw || '[]')
    if (Array.isArray(parsed)) {
      return [...new Set(parsed.map((x: unknown) => digitsOnly(String(x))).filter(Boolean))] as string[]
    }
  } catch {
    // fallthrough
  }
  return []
}

async function readAgentAllowlist(): Promise<string[]> {
  const raw = await getBotSetting('agent_allowlist')
  try {
    const parsed = JSON.parse(raw || '[]')
    if (Array.isArray(parsed)) {
      return [...new Set(parsed.map((x: unknown) => digitsOnly(String(x))).filter(Boolean))] as string[]
    }
  } catch {
    // fallthrough
  }
  return []
}

function nonNegativeInt(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback
}

/**
 * AI limits are edited in a form, so coerce them before they reach the bot.
 * A stray NaN or negative would otherwise be stored and silently disable a
 * limit or an entire feature.
 */
function sanitizeSetting(key: string, value: unknown): unknown {
  if (key === 'ai_usage_limits' && value && typeof value === 'object') {
    const input = value as Record<string, Record<string, unknown>>
    return (['free', 'premium', 'admin'] as const).reduce<Record<string, unknown>>((out, tier) => {
      const row = input[tier] || {}
      out[tier] = {
        daily_requests: nonNegativeInt(row.daily_requests),
        daily_tokens: nonNegativeInt(row.daily_tokens),
        monthly_tokens: nonNegativeInt(row.monthly_tokens),
      }
      return out
    }, {})
  }

  if (key === 'ai_feature_controls' && value && typeof value === 'object') {
    const input = value as Record<string, Record<string, unknown>>
    const out: Record<string, unknown> = {}
    for (const [feature, raw] of Object.entries(input)) {
      const row = raw || {}
      const control: Record<string, unknown> = { enabled: row.enabled !== false }
      if (row.daily_limit_per_biz !== undefined && row.daily_limit_per_biz !== '') {
        control.daily_limit_per_biz = nonNegativeInt(row.daily_limit_per_biz)
      }
      if (row.monthly_limit_per_biz !== undefined && row.monthly_limit_per_biz !== '') {
        control.monthly_limit_per_biz = nonNegativeInt(row.monthly_limit_per_biz)
      }
      out[feature] = control
    }
    return out
  }

  if (key === 'ai_quota_alerts' && value && typeof value === 'object') {
    const input = value as Record<string, unknown>
    const threshold = (raw: unknown) => Math.min(100, Math.max(1, nonNegativeInt(raw, 80)))
    return {
      warning_threshold_pct: threshold(input.warning_threshold_pct),
      critical_threshold_pct: threshold(input.critical_threshold_pct),
      notified_at: typeof input.notified_at === 'string' ? input.notified_at : null,
    }
  }

  if (key === 'ai_model_config' && value && typeof value === 'object') {
    const input = value as Record<string, unknown>
    const models = Array.isArray(input.allowed_models)
      ? input.allowed_models.filter((m): m is string => typeof m === 'string' && !!m.trim()).map(m => m.trim())
      : []
    return {
      default_model: String(input.default_model || '').trim(),
      fallback_model: String(input.fallback_model || '').trim(),
      allowed_models: models,
    }
  }

  return value
}

async function getJsonSetting<T>(key: string, defaultValue: T): Promise<T> {
  const raw = await getBotSetting(key)
  if (!raw) return defaultValue
  try {
    return JSON.parse(raw) as T
  } catch {
    return defaultValue
  }
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  const state = await prioritySwitchState()
  const root = digitsOnly(process.env.ADMIN_WHATSAPP || '')
  const override = ((await getBotSetting('channel_link')) || '').trim()
  const envLink = (process.env.CHANNEL_LINK || '').trim()

  // Fetch AI settings
  const [
    aiGlobalPaused,
    aiFeatureControls,
    aiUsageLimits,
    aiModelConfig,
    aiQuotaAlerts,
  ] = await Promise.all([
    getJsonSetting('ai_global_paused', { paused: false }),
    getJsonSetting('ai_feature_controls', DEFAULT_FEATURE_CONTROLS),
    getJsonSetting('ai_usage_limits', DEFAULT_USAGE_LIMITS),
    getJsonSetting('ai_model_config', DEFAULT_MODEL_CONFIG),
    getJsonSetting('ai_quota_alerts', DEFAULT_QUOTA_ALERTS),
  ])

  return NextResponse.json({
    enabled: state.enabled,
    price: state.price,
    launchAt: await getLaunchAt(),
    countAt: await getCountAt(),
    adminWhatsAppSet: !!process.env.ADMIN_WHATSAPP,
    // Digits only, so the panel can show whether owner messages will carry the
    // bot's contact line or fall back to omitting it.
    botNumber: digitsOnly(process.env.WHATSAPP_BOT_NUMBER || ''),
    root: root ? `+${root}` : '',
    allowlist: await readAllowlist(),
    agents: await readAgentAllowlist(),
    channelLink: { override, env: envLink },
    // Portal switch for the bot's "can you make me a website" reply, so this
    // no longer needs a code change. Missing keys mean on + built-in wording.
    websiteReply: {
      enabled: ((await getBotSetting('website_reply_enabled')) || 'on').trim() !== 'off',
      pitch: (await getBotSetting('website_pitch_text')) || '',
    },
    // Off by default: the floating live-activity feed is an admin tool unless
    // this switch publishes it to every visitor.
    activityFeedPublic: ((await getBotSetting('activity_feed_public')) || 'off').trim() === 'on',
    // Master switch for every automatic WhatsApp message to admin numbers
    // (verification notices, new-business alerts, forwarding copies). Off
    // keeps the monthly free Meta service messages for customers.
    adminWhatsAppAlerts: await adminAlertsEnabled(),
    // Off by default: new listings do not get an automatic website or AI site
    // copy. An admin can still turn one website on for a listing later.
    autoSiteOnRegistration: await autoSiteOnRegistrationEnabled(),
    // Admin WhatsApp warning before a customer's 24h reply window closes.
    replyWindowAlert: {
      enabled: ((await getBotSetting('wa_window_warn_enabled')) || 'on').trim() !== 'off',
      leadHours: Math.min(
        12,
        Math.max(1, Math.round(Number(await getBotSetting('wa_window_warn_lead_hours')) || 3))
      ),
    },
    // Who receives what after a registration (owner confirmation, admin
    // forwarding copies, agent receipt).
    registrationRouting: await getRegistrationRouting(),
    // AI Controls
    ai_global_paused: aiGlobalPaused,
    ai_feature_controls: aiFeatureControls,
    ai_usage_limits: aiUsageLimits,
    ai_model_config: aiModelConfig,
    ai_quota_alerts: aiQuotaAlerts,
    // Payment + pricing controls (admin can toggle gateway and edit prices).
    // Resolved so prices match the canonical store in Admin → Pricing.
    paymentSettings: await (await import('@/lib/bot-pricing')).getPaymentSettings(),
    // Bot message overrides (key -> text)
    botMessages: await getJsonSetting('bot_messages', {}),
  })
}

export async function PATCH(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    // Allow partial updates: { key: value }
    const entries = Object.entries(body)
    if (entries.length === 0) {
      return NextResponse.json({ error: 'no fields provided' }, { status: 400 })
    }

    for (const [key, value] of entries) {
      const saved = await setBotSetting(key, JSON.stringify(sanitizeSetting(key, value)))
      if (!saved) {
        return NextResponse.json({ error: `could not save ${key}` }, { status: 500 })
      }
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const action = String(body?.action || 'switch')

    if (action === 'admin_add' || action === 'admin_del') {
      const num = digitsOnly(String(body?.number || ''))
      if (!num || num.length < 10) return NextResponse.json({ error: 'use a full phone number, e.g. 2637…' }, { status: 400 })
      const current = await readAllowlist()
      const next =
        action === 'admin_add'
          ? [...new Set([...current, num])]
          : current.filter(n => n !== num)
      if (action === 'admin_add' && next.length > MAX_ADMINS) {
        return NextResponse.json({ error: `list is full (${MAX_ADMINS} admins max)` }, { status: 400 })
      }
      await setBotSetting('admin_allowlist', JSON.stringify(next))
      return NextResponse.json({ ok: true, allowlist: next })
    }

    if (action === 'agent_add' || action === 'agent_del') {
      const num = digitsOnly(String(body?.number || ''))
      if (!num || num.length < 10) return NextResponse.json({ error: 'use a full phone number, e.g. 2637…' }, { status: 400 })
      const current = await readAgentAllowlist()
      const next =
        action === 'agent_add'
          ? [...new Set([...current, num])]
          : current.filter(n => n !== num)
      await setBotSetting('agent_allowlist', JSON.stringify(next))
      return NextResponse.json({ ok: true, agents: next })
    }

    if (action === 'admin_alerts_set') {
      const enabled = body?.enabled !== false
      const ok = await setAdminAlertsEnabled(enabled)
      if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      return NextResponse.json({ ok: true, enabled })
    }

    if (action === 'auto_site_registration_set') {
      const enabled = body?.enabled === true
      const ok = await setAutoSiteOnRegistration(enabled)
      if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      return NextResponse.json({ ok: true, enabled })
    }

    if (action === 'website_reply_set') {
      const enabled = body?.enabled !== false
      const pitch = String(body?.pitch || '').slice(0, 800)
      await setBotSetting('website_reply_enabled', enabled ? 'on' : 'off')
      await setBotSetting('website_pitch_text', pitch)
      return NextResponse.json({ ok: true, enabled, pitch })
    }

    if (action === 'activity_feed_public_set') {
      const enabled = body?.enabled === true
      await setBotSetting('activity_feed_public', enabled ? 'on' : 'off')
      return NextResponse.json({ ok: true, enabled })
    }

    if (action === 'registration_routing_set') {
      const ok = await setRegistrationRouting({
        forwardTo: Array.isArray(body?.forwardTo) ? body.forwardTo : [],
        forwardOnAdminAdd: body?.forwardOnAdminAdd !== false,
        confirmSelfRegistration: body?.confirmSelfRegistration !== false,
        agentReceipt: body?.agentReceipt !== false,
      })
      if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      return NextResponse.json({ ok: true, registrationRouting: await getRegistrationRouting() })
    }

    if (action === 'channel_set') {
      const link = String(body?.link || '').trim()
      if (!/^https?:\/\/\S+$/.test(link)) {
        return NextResponse.json({ error: 'paste a full link starting with https://' }, { status: 400 })
      }
      await setBotSetting('channel_link', link.slice(0, 200))
      return NextResponse.json({ ok: true })
    }

    if (action === 'channel_clear') {
      await setBotSetting('channel_link', '')
      return NextResponse.json({ ok: true })
    }

    if (action === 'reply_window_set') {
      const enabled = body?.enabled !== false
      const raw = Math.round(Number(body?.leadHours))
      if (!Number.isFinite(raw) || raw < 1 || raw > 12) {
        return NextResponse.json({ error: 'lead time must be between 1 and 12 hours' }, { status: 400 })
      }
      await setBotSetting('wa_window_warn_enabled', enabled ? 'on' : 'off')
      await setBotSetting('wa_window_warn_lead_hours', String(raw))
      return NextResponse.json({ ok: true, enabled, leadHours: raw })
    }

    if (action === 'payment_settings_set') {
      const settings = (body?.settings || {}) as {
        enabled?: boolean
        business?: Record<string, number>
        personal?: Record<string, number>
        bidding?: Record<string, number>
      }

      // Keep the canonical pricing store in sync so the plan list shown to the
      // owner and the amount actually charged agree. Bidding values are the
      // only ones unique to this setting.
      if (settings.business || settings.personal) {
        const current = await getPricing()
        const ok = await setPricing({
          ...current,
          business: { ...current.business, ...(settings.business || {}) },
          personal: { ...current.personal, ...(settings.personal || {}) },
        })
        if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      }
      if (typeof settings.enabled === 'boolean') {
        const ok = await setPricingEnabled(settings.enabled)
        if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      }

      const existing = await getBotSetting('payment_settings')
      let saved: Record<string, unknown> = {}
      try {
        saved = existing ? JSON.parse(existing) : {}
      } catch {
        saved = {}
      }
      await setBotSetting('payment_settings', JSON.stringify({ ...saved, bidding: settings.bidding || saved.bidding || {} }))
      revalidatePath('/admin')
      return NextResponse.json({ ok: true })
    }

    if (action === 'bot_messages_set') {
      await setBotSetting('bot_messages', JSON.stringify(body?.messages || {}))
      return NextResponse.json({ ok: true })
    }

    // Launch reset: dashboards count from now on. Nothing is deleted — the
    // cutoff only hides older payments, subscriptions and activity.
    if (action === 'launch_reset') {
      const at = new Date().toISOString()
      const ok = await setLaunchAt(at)
      if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      revalidatePath('/admin')
      return NextResponse.json({ ok: true, launchAt: at })
    }

    if (action === 'launch_clear') {
      const ok = await setLaunchAt(null)
      if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      revalidatePath('/admin')
      return NextResponse.json({ ok: true, launchAt: null })
    }

    // Counter reset: total/verified businesses, accounts and the category and
    // city charts start from now. The directory itself is untouched. Guarded
    // by the admin password because zeroing live inventory numbers is easy to
    // confuse with a data wipe.
    if (action === 'launch_counts_reset' || action === 'launch_counts_clear') {
      if (!(await verifyAdminPassword(body?.password))) {
        return NextResponse.json({ error: 'wrong password' }, { status: 401 })
      }
      const at = action === 'launch_counts_reset' ? new Date().toISOString() : null
      const ok = await setCountAt(at)
      if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
      revalidatePath('/admin')
      return NextResponse.json({ ok: true, countAt: at })
    }

    // Default: the priority supplier switch (legacy shape without action).
    const enabled = body?.enabled === true
    const price = String(body?.price || '$3/month').slice(0, 40)
    const ok = await setPrioritySwitch(enabled, price)
    if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
    return NextResponse.json({ ok: true, enabled, price })
  } catch {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }
}
