import { revalidatePath } from 'next/cache'
import { getSupabase } from '@/lib/supabase-server'
import {
  sendWhatsAppMessage,
  sendWhatsAppTemplateTracked,
  sendWhatsAppTextTracked,
} from '@/lib/whatsapp'
import { SITE_URL } from '@/lib/site-url'
import { businessLinks } from '@/lib/business-links'
import { digitsOnly } from '@/lib/phone'
import { getBotSetting } from '@/lib/bot-settings'
import { renderChannelPitch } from '@/lib/bot-templates'
import { portalAccessLines } from '@/lib/portal-invite'
import { recordVerification } from '@/lib/verification-log'

// Shared admin-verify engine: the WhatsApp bot and the dashboard mirror the
// same rules here — fuzzy name lookup, day-based grants, and the "you are
// live" owner notification with every link the owner gets at go-live.

export interface VerifyCandidate {
  id: string
  name: string
  phone: string | null
  slug: string | null
  username: string | null
  city: string | null
  verified: boolean
  payment_status: string | null
  created_at: string
}

const CANDIDATE_COLUMNS = 'id, name, phone, slug, username, city, verified, payment_status, created_at'

function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length || !b.length) return Math.max(a.length, b.length)
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
    prev = cur
  }
  return prev[b.length]
}

// 0..1 similarity between two normalized names.
function nameSimilarity(a: string, b: string): number {
  if (!a || !b) return 0
  if (a === b) return 1
  const dist = levenshtein(a, b)
  const sim = 1 - dist / Math.max(a.length, b.length)
  // Containment bonus: "diamond trading" inside "diamond tradings cc" is a hit.
  const containment = a.includes(b) || b.includes(a) ? 0.85 : 0
  return Math.max(sim, containment)
}

// Fuzzy business lookup for admin commands. Tokens match via ILIKE, then the
// best candidate wins by normalized-name similarity — a typo'd query still
// finds its target.
export async function findBusinessesByName(
  query: string,
  limit = 6
): Promise<VerifyCandidate[]> {
  const norm = normalizeName(query)
  if (!norm) return []
  const tokens = norm.split(' ').filter(t => t.length >= 3)
  if (!tokens.length) return []

  const supabase = getSupabase()
  const { data } = await supabase
    .from('businesses')
    .select(CANDIDATE_COLUMNS)
    .or(tokens.map(t => `name.ilike.%${t}%`).join(','))
    .order('created_at', { ascending: false })
    .limit(50)
  const rows = (data as VerifyCandidate[]) || []
  if (!rows.length) return []

  return rows
    .map(r => {
      const sim = nameSimilarity(norm, normalizeName(r.name))
      // Exact business id / username match is a perfect hit.
      const idHit =
        (r.username && norm.replace(/\s+/g, '') === r.username.toLowerCase()) ||
        (r.phone && norm.replace(/\s+/g, '') === digitsOnly(r.phone))
      return { cand: r, sim: idHit ? 1 : sim }
    })
    .sort((a, b) => b.sim - a.sim)
    .slice(0, limit)
    .map(x => x.cand)
}

export function bestNameSimilarity(query: string, name: string): number {
  return nameSimilarity(normalizeName(query), normalizeName(name))
}

// Approve (or re-grant) a listing for N days: writes/extends an active
// listing_subscriptions row so the existing cron reminders + expiry machinery
// takes over automatically. Unpaid admin grants expire instead of running
// forever.
export async function activateListingForDays(
  businessId: string,
  days: number
): Promise<{ ok: boolean; error?: string; expiresAt?: string }> {
  const supabase = getSupabase()
  const now = new Date()

  const { data: existing } = await supabase
    .from('listing_subscriptions')
    .select('id, expires_at, amount, is_trial, paynow_reference')
    .eq('business_id', businessId)
    .eq('status', 'active')
    .maybeSingle()

  const base =
    existing?.expires_at && new Date(existing.expires_at) > now
      ? new Date(existing.expires_at)
      : now
  const expiresAt = new Date(base.getTime() + days * 86400000)

  // A verify grant is free time, not a sale. `is_trial` keeps it out of the
  // revenue and subscription reports, and no trial clock is set here: this is
  // not the 90-day trial, so approving a listing does not spend it.
  const freeGrant = (row: { amount?: number | null; paynow_reference?: string | null }) =>
    Number(row.amount || 0) <= 0 && !row.paynow_reference

  if (existing) {
    const { error } = await supabase
      .from('listing_subscriptions')
      .update({
        expires_at: expiresAt.toISOString(),
        renewal_notified_at: null,
        ...(freeGrant(existing) ? { is_trial: true, auto_confirmed_at: null } : {}),
      })
      .eq('id', existing.id)
    if (error) return { ok: false, error: error.message }
  } else {
    const { error } = await supabase
      .from('listing_subscriptions')
      .insert({
        business_id: businessId,
        status: 'active',
        amount: 0,
        plan: '1m',
        started_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        is_trial: true,
      })
    if (error) return { ok: false, error: error.message }
  }

  const { error: bizError } = await supabase
    .from('businesses')
    .update({
      verified: true,
      payment_status: 'active',
      listing_activated_at: now.toISOString(),
    })
    .eq('id', businessId)
  if (bizError) return { ok: false, error: bizError.message }

  // Admin approval makes the listing live — refresh the homepage carousel now.
  try {
    revalidatePath('/')
  } catch {
    // Outside a request scope (scripts, cold jobs) there is nothing to purge.
  }

  return { ok: true, expiresAt: expiresAt.toISOString() }
}

// The go-live moment, shared by the dashboard Approve button and the bot
// verify command: approved template (works outside the 24h window) followed
// by a best-effort links message — profile, auto-generated website, portal —
// plus the channel pitch. The website link lands here, not just on payment.
export async function notifyBusinessLive(
  biz: {
    name: string
    phone: string | null
    slug: string | null
    id: string
    username?: string | null
    editToken?: string | null
    shortUrl?: string | null
  },
  opts: { actor?: 'dashboard' | 'bot'; reason?: string | null; ownerPhone?: string | null } = {}
): Promise<void> {
  // The owner is the person who registered with the bot, so that chat number
  // wins over the listing's public number when a caller knows it. Older rows
  // were saved with a different number typed into the listing (the calls
  // number); the attribution column links them back to the registrant.
  //
  // The same read fetches the listing's short link, so the go-live message can
  // use the URL the team created instead of the long profile path.
  let registrant = ''
  let shortUrl = ''
  try {
    const supabase = getSupabase()
    const withShort = await supabase
      .from('businesses')
      .select('added_by_phone, added_via, short_url')
      .eq('id', biz.id)
      .maybeSingle()
    if (withShort.error) {
      // A database without migration 050 still gets the go-live message.
      const plain = await supabase
        .from('businesses')
        .select('added_by_phone, added_via')
        .eq('id', biz.id)
        .maybeSingle()
      if (plain.data && plain.data.added_via === 'self') {
        registrant = digitsOnly(plain.data.added_by_phone || '')
      }
    } else if (withShort.data) {
      if (withShort.data.added_via === 'self') {
        registrant = digitsOnly(withShort.data.added_by_phone || '')
      }
      shortUrl = String(withShort.data.short_url || '')
    }
  } catch {
    // A missing attribution column must never block the go-live message.
  }
  const ownerPhone = digitsOnly(opts.ownerPhone || registrant || biz.phone || '')
  if (!ownerPhone) {
    await recordVerification({
      businessId: biz.id,
      businessName: biz.name,
      phone: null,
      action: 'approved',
      actor: opts.actor || 'dashboard',
      reason: opts.reason || '',
      notify: { channel: 'none', ok: false, error: 'The listing has no phone number to notify.' },
    })
    return
  }
  const to = '+' + ownerPhone
  const links = businessLinks({
    id: biz.id,
    slug: biz.slug,
    username: biz.username,
    short_url: biz.shortUrl || shortUrl,
  })

  // Businesses registered through WhatsApp never chose a password, so a
  // "log in with @username" line alone leaves them locked out of the portal.
  // Send the account-setup link instead when no portal account exists yet.
  const portalLines = await portalAccessLines(getSupabase(), {
    id: biz.id,
    username: biz.username ?? null,
    editToken: biz.editToken ?? null,
  })

  const details = [
    '✅ *Your listing has been verified successfully!*',
    '',
    `${biz.name} is now live${biz.username ? ` (@${biz.username})` : ''} — customers can find you and your products in search now.`,
    '',
    `🏢 Profile: ${links.profile}`,
    `🌐 Website: ${links.website}`,
    '',
    ...portalLines,
    '',
    '*How to add products to your online shop (with or without photos)*',
    '📸 With a photo: send the product photo, then reply or caption it with *name price* (e.g. *bread $2*) — it lands on your website shop shelf.',
    '📝 Without a photo: open your portal → Shop and add name + price (photo optional) — it still appears on your website and in search.',
    '🌐 Website + portfolio + channel update automatically when you add a product.',
    '',
    'Reply *help* anytime.',
  ].join('\n')

  // Free-form first: it carries every detail and works while the owner's 24h
  // window is open (they just registered and searched while waiting). A
  // missing or renamed Meta template used to swallow the whole go-live
  // message; now the template is only the out-of-window fallback.
  //
  // Serverless freezes the function the instant the last awaited task ends,
  // killing any send still in flight — so every send here is awaited.
  let channel: 'text' | 'template' = 'text'
  let deliverError = ''
  const textSend = await sendWhatsAppTextTracked(to, details)
  let sent = textSend.ok
  if (!sent) {
    // 131047 is Meta's "re-engagement message": the owner has not written in
    // the last 24h, so free-form text is refused. Retry automatically with the
    // approved go-live template, which is allowed outside that window.
    const reason = textSend.errorCode
      ? `${textSend.errorCode}: ${textSend.errorTitle || 'refused'}`
      : textSend.errorTitle || 'refused'
    console.warn(
      `[admin-verify] free-form go-live to +${ownerPhone} refused (${reason}); retrying with template`
    )
    channel = 'template'
    let templateOk = false
    try {
      const templateSend = await sendWhatsAppTemplateTracked(
        to,
        process.env.WHATSAPP_TEMPLATE_APPROVED || 'you_are_live',
        [biz.name, links.profile]
      )
      templateOk = templateSend.ok
      if (!templateOk) {
        deliverError = templateSend.errorCode
          ? `${templateSend.errorCode}: ${templateSend.errorTitle || 'template refused'}`
          : templateSend.errorTitle || 'The approved go-live template was refused.'
      }
    } catch (e) {
      console.error('[admin-verify] go-live template failed:', e)
      deliverError = String((e as Error)?.message || e)
    }
    sent = templateOk
    if (!templateOk) {
      deliverError =
        deliverError ||
        'Free-form text was refused (24h window closed) and the approved template did not send.'
      const admin = (process.env.ADMIN_WHATSAPP || '').replace(/\D/g, '')
      if (admin) {
        try {
          await sendWhatsAppMessage(
            '+' + admin,
            [
              `⚠️ Go-live message could not reach *${biz.name}* (+${ownerPhone}).`,
              'Meta blocked free-form text (24h window closed) and the approved template is not configured.',
              'Ask them to send *hi* to the bot, then run *welcome ' + biz.name + '* to resend these details:',
              '',
              details,
            ].join('\n')
          )
        } catch (e) {
          console.error('[admin-verify] admin delivery alert failed:', e)
        }
      }
    }
  }

  // The trail keeps the exact go-live text, so an owner who never received it
  // can still be read out from the portal.
  await recordVerification({
    businessId: biz.id,
    businessName: biz.name,
    phone: ownerPhone,
    action: 'approved',
    actor: opts.actor || 'dashboard',
    reason: opts.reason || '',
    notify: {
      channel,
      ok: sent,
      to: ownerPhone,
      body: details,
      error: deliverError,
    },
  })

  const chOverride = await getBotSetting('channel_link')
  const chLink = (chOverride || process.env.CHANNEL_LINK || '').trim()
  if (chLink) {
    try {
      await sendWhatsAppMessage(to, renderChannelPitch(chLink))
    } catch (e) {
      console.error('[admin-verify] channel pitch failed:', e)
    }
  }
}
