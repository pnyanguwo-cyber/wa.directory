import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getSupabase } from '@/lib/supabase-server'
import { sendWhatsAppMessage, sendInteractiveList, sendInteractiveButtons, fetchMediaUrl } from '@/lib/whatsapp'
import { logBotMessage } from '@/lib/bot-log'
import { logActivity } from '@/lib/activity-log'
import {
  handleBidCommand,
  handleBidCategorySelection,
  handleBidCitySelection,
  handleBidAmount,
  handleBidConfirm,
  handleMyBidsCommand,
  handleOutbidCommand
} from '@/lib/bot-bidding'
import {
  startRegistrationFlow,
  handleRegistrationMessage,
  handleRegistrationImage,
  chooseRegistrationPlan,
} from '@/lib/bot-registration'
import { startTrialForBusiness, isTrialEligible } from '@/lib/trial-helpers'
import { PLAN_CONFIG, formatUsd, TRIAL_PLAN_LABEL, type PlanType } from '@/types'
import { getPricing, pricingEnabled } from '@/lib/pricing'
import { logOnboarding, maskPhone } from '@/lib/onboarding-log'
import { formatHarareDate, getHarareStartOfDay } from '@/lib/date-utils'
import {
  getConversationState,
  hasActiveOnboardingState,
  isInPaymentFlow,
  setConversationState,
  updateConversationContext,
  clearConversationState,
  ConversationState,
} from '@/lib/bot-state'
import {
  routeHelpSelection,
  handleHelpCommand,
} from '@/lib/bot-help'
import { SITE_URL } from '@/lib/site-url'
import { markDelivery, recordVerification, type DeliveryTarget } from '@/lib/verification-log'
import { businessLinks, businessProfileLink } from '@/lib/business-links'

export const dynamic = 'force-dynamic'

const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN!
const APP_SECRET = process.env.WHATSAPP_APP_SECRET!

// GET: Meta verification challenge
export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get('hub.mode')
  const token = request.nextUrl.searchParams.get('hub.verify_token')
  const challenge = request.nextUrl.searchParams.get('hub.challenge')

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } })
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
}

// POST: Incoming messages
export async function POST(request: NextRequest) {
  // 1. Verify HMAC signature
  const signature = request.headers.get('x-hub-signature-256')?.replace('sha256=', '')
  const body = await request.text()

  if (!signature || !APP_SECRET) {
    console.warn('[webhook] Missing signature or APP_SECRET')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const expected = crypto.createHmac('sha256', APP_SECRET).update(body).digest('hex')

  if (signature !== expected) {
    console.warn('[webhook] Invalid signature')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let payload: any
  try {
    payload = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // 2. Process each entry
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field === 'messages') {
        await handleMessages(change.value)
        // Delivery receipts arrive in the same `messages` field payload.
        await handleStatuses(change.value)
      }
    }
  }

  return NextResponse.json({ status: 'ok' })
}

/**
 * Delivery receipts for our own outbound messages: `delivered`, `read`, or
 * `failed` with a reason (no WhatsApp on that number, blocked, expired...).
 * Meta accepts a send even when the phone never gets it, so these receipts are
 * the only proof a verification message actually landed. A failure is written
 * against the verification row it belongs to and pushed to the admin line, so
 * an owner who never heard anything is noticed instead of guessed at.
 */
async function handleStatuses(value: any) {
  const statuses = value?.statuses
  if (!Array.isArray(statuses)) return

  for (const st of statuses) {
    const status = String(st?.status || '')
    const to = String(st?.recipient_id || '')
    if (!to) continue
    // Per-message ticks in the admin chat: the receipt quotes the wamid the
    // send returned, so only that row changes — never the whole conversation.
    await markMessageDelivery(String(st?.id || ''), status, to)
    if (status === 'failed') {
      const err = st?.errors?.[0]
      const reason = err
        ? `${err.code ? `${err.code}: ` : ''}${err.title || err.message || 'Meta could not deliver the message.'}`
        : 'Meta reported the message was not delivered.'
      const hit = await markDelivery(to, 'failed', reason)
      if (hit) await alertUndelivered(hit, reason)
    } else if (status === 'delivered' || status === 'read') {
      await markDelivery(to, status)
    }
  }
}

/**
 * Store a receipt against the transcript row that carries the wamid. Fails
 * silently before migration 048 (the columns do not exist yet).
 */
async function markMessageDelivery(wamid: string, status: string, to: string) {
  if (!wamid) return
  const allowed = new Set(['sent', 'delivered', 'read', 'failed'])
  if (!allowed.has(status)) return
  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('bot_messages')
      .update({ delivery_status: status })
      .eq('wamid', wamid)
      .select('id')
    if (error) return
    if (data?.length) return

    // Bot sends are logged without a wamid (they go through the older text /
    // button helpers), so a receipt cannot quote a row yet. Attach it to the
    // newest outbound row for that number that is still untracked and fresh —
    // subsequent receipts then match by wamid and keep the tick accurate.
    if (status !== 'delivered' && status !== 'read') return
    const digits = String(to || '').replace(/\D/g, '')
    if (!digits) return
    const since = new Date(Date.now() - 30 * 60_000).toISOString()
    const { data: latest } = await supabase
      .from('bot_messages')
      .select('id')
      .in('phone', [digits, `+${digits}`])
      .eq('dir', 'out')
      .is('wamid', null)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (latest?.id) {
      await supabase
        .from('bot_messages')
        .update({ wamid, delivery_status: status })
        .eq('id', latest.id)
    }
  } catch {
    // Migration not applied — ticks stay at the send state.
  }
}

/** Tell the admin line that a verification message never arrived, with links. */
async function alertUndelivered(hit: DeliveryTarget, reason: string) {
  const admin = (process.env.ADMIN_WHATSAPP || '').replace(/\D/g, '')
  if (!admin) return
  try {
    const { data: biz } = await getSupabase()
      .from('businesses')
      .select('name, slug, username, phone')
      .eq('id', hit.businessId || '')
      .maybeSingle()
    // Prefer the stored short link; a database without migration 050 simply
    // returns no row and the /u/ or full URL is used instead.
    const { data: shortRow } = await getSupabase()
      .from('businesses')
      .select('short_url')
      .eq('id', hit.businessId || '')
      .maybeSingle()
    const links = businessLinks({
      ...((biz || {}) as { slug?: string | null; username?: string | null }),
      short_url: (shortRow as { short_url?: string | null } | null)?.short_url || '',
    })
    await sendWhatsAppMessage(
      admin,
      [
        '⚠️ *Verification message NOT delivered*',
        '',
        `${biz?.name || hit.businessName} · +${hit.phone}`,
        `Reason: ${reason}`,
        links.profile ? `Profile: ${links.profile}` : '',
        links.website ? `Website: ${links.website}` : '',
        '',
        `Relay it from Admin → Verifications, or run *verify message ${biz?.name || hit.businessName}* in the bot.`,
      ]
        .filter(Boolean)
        .join('\n')
    )
  } catch (e) {
    console.error('[webhook] undelivered alert failed:', e)
  }
}

/**
 * Transcript logging for inbound media: Meta sends only a media id, so we
 * resolve it to a short-lived public URL and store that (or a friendly
 * placeholder when resolution fails). Returns true when the message was
 * media and has been logged.
 */
async function inboundMediaLog(phone: string, msg: any, text: string): Promise<boolean> {
  const type: string = msg.type || ''
  if (type === 'image' || type === 'sticker' || type === 'video') {
    const media = msg[type]
    const caption = (media?.caption || text || '').trim()
    // Store the media id ("wa-media:<id>"), not Meta's short-lived download
    // URL: the URL expires within minutes, while the id can still be streamed
    // and downloaded from the admin's evidence view for weeks.
    await logBotMessage(
      phone,
      'in',
      type,
      media?.id ? `wa-media:${media.id}${caption ? ` ${caption}` : ''}` : caption || (type === 'image' ? 'Photo' : type)
    )
    return true
  }
  if (type === 'audio' || type === 'voice' || type === 'ptt') {
    const media = msg[type]
    const url = media?.id ? await fetchMediaUrl(media.id) : null
    await logBotMessage(phone, 'in', 'voice', url || 'Voice message')
    return true
  }
  if (type === 'document') {
    const media = msg.document
    const url = media?.id ? await fetchMediaUrl(media.id) : null
    const name = media?.filename || 'Document'
    await logBotMessage(phone, 'in', 'document', url || `${name} (${media?.mime_type || 'file'})`)
    return true
  }
  if (type === 'location' && msg.location) {
    const { latitude, longitude, name, address } = msg.location
    const coords = latitude != null && longitude != null ? `${latitude}, ${longitude}` : 'Shared location'
    await logBotMessage(phone, 'in', 'location', [name || address, coords].filter(Boolean).join(' · '))
    return true
  }
  return false
}

function looksLikeBusinessListing(text: string): boolean {
  const t = (text || '').trim()
  if (t.length < 30) return false
  const lower = t.toLowerCase()
  const labels = ['name:', 'phone:', 'city:', 'category:', 'categories:', 'bio:', 'description:', 'address:', 'area:', 'website:', 'prices:', 'price:', 'email:']
  const labelHits = labels.filter(l => lower.includes(l)).length
  // Two or more labelled fields is unambiguous: this is a listing being pasted.
  if (labelHits >= 2) return true
  // A buyer asking for something ("looking for a plumber in Harare, call
  // 077…") is a search, never a listing paste. Starting registration would
  // hijack their question, so bail out before the phone/city heuristics.
  if (/\b(looking for|searching for|where can i|do you have|i need|i want to buy|recommend|anyone know|who sells)\b/i.test(lower)) {
    return false
  }
  const hasPhone = /(?:\+?263|0)\s?7\d[\s-]?\d{3}[\s-]?\d{4}/.test(t)
  const hasCity = /harare|bulawayo|mutare|gweru|masvingo|chinhoyi|kadoma|kwekwe|bindura|marondera|chegutu|zvishavane|shurugwi|karoi|kariba|hwange|rusape|chiredzi|nyanga/i.test(t)
  const chunks = t.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean)
  const multi = chunks.length >= 3
  // A number plus a city (or several separated details) reads as a listing.
  if (hasPhone && (hasCity || multi)) return true
  // Plain prose only counts when it also talks about a trade: this keeps
  // ordinary multi-clause messages ("Hi, I'm in Harare, how does this work?")
  // out of the registration flow.
  const businessWords = /\b(selling|sell|services?|products?|shop|store|hardware|salon|barber|plumber|electrician|carpenter|tailor|bakery|restaurant|pharmacy|clinic|garage|workshop|supplier|dealer|wholesale|retail|company|enterprise|trading|investments?|transport|logistics|academy|school|consultants?)\b/i.test(lower)
  if (multi && hasCity && businessWords && t.length > 60) return true
  return false
}

async function handleMessages(value: any) {
  const contacts = value.contacts || []
  const messages = value.messages || []

  for (const msg of messages) {
    const phone = msg.from // already in international format (e.g. "263771234567")
    const text = msg.text?.body?.trim() || ''
    const msgId = msg.id

    // Inbound media must reach the transcript too, not just text: without
    // this, admin/business chat views show numbers and references for
    // anything the customer sent as a photo, voice note or location.
    const media = await inboundMediaLog(phone, msg, text)
    if (media) {
      logActivity({
        kind: 'bot_message',
        channel: 'whatsapp',
        actor: phone ? `+${phone}` : 'WhatsApp user',
        summary: 'messaged the chat bot',
        detail: { type: msg.type },
      }).catch(() => {})
      const stateData = await getConversationState(phone)
      // Only an explicit registration state may treat an image as business
      // material. Images sent during a search/bid never enter registration.
      const registrationImageState =
        stateData?.state === 'REGISTRATION_AWAITING_IMAGE' ||
        stateData?.state === 'REGISTRATION_FLOW_ACTIVE'
      if (registrationImageState && msg.type === 'image') {
        const url = await fetchMediaUrl(msg.image.id)
        if (url) {
          const res = await fetch(url)
          const bytes = new Uint8Array(await res.arrayBuffer())
          await handleRegistrationImage(phone, bytes, text)
        }
      } else if (msg.type === 'image') {
        logOnboarding('image_ignored_non_registration', {
          phone: maskPhone(phone),
          state: stateData?.state || 'none',
        })
      }
      continue
    }

    // Handle interactive messages (button_reply, list_reply) - these have no text body
    if (msg.type === 'interactive' && msg.interactive) {
      const interactive = msg.interactive
      const interactiveType = interactive.type // 'button_reply' or 'list_reply'
      const replyId = interactive.button_reply?.id || interactive.list_reply?.id
      const replyTitle = interactive.button_reply?.title || interactive.list_reply?.title

      if (replyId) {
        await logBotMessage(phone, 'in', 'interactive', `${interactiveType}: ${replyId} (${replyTitle || ''})`)
        logActivity({
          kind: 'bot_message',
          channel: 'whatsapp',
          actor: phone ? `+${phone}` : 'WhatsApp user',
          summary: 'messaged the chat bot',
          detail: { type: 'interactive' },
        }).catch(() => {})
        // Route interactive reply based on ID
        await handleInteractiveReply(phone, replyId, replyTitle)
        continue
      }
    }

    if (!text) continue

    await logBotMessage(phone, 'in', msg.type, text)
    // Live feed: a buyer is talking to the chatbot. The message body stays in
    // the transcript; the feed only needs to show that the bot is in use.
    logActivity({
      kind: 'bot_message',
      channel: 'whatsapp',
      actor: phone ? `+${phone}` : 'WhatsApp user',
      summary: 'messaged the chat bot',
      detail: { type: msg.type },
    }).catch(() => {})

    // Normalise the incoming text so bracketed help-menu entries such as
    // "[Register another business]" and stray spacing are matched reliably.
    const normalized = text.toLowerCase().replace(/[\[\]]/g, '').trim().replace(/\s+/g, ' ')

    // Global cancel: works in ANY conversation state, including the stuck
    // AWAITING_ADMIN_REVIEW loop, so the user is never trapped.
    if (normalized === 'cancel' || normalized === 'end' || normalized === 'stop' ||
        normalized === 'quit' || normalized === 'abort' || normalized === 'exit') {
      await clearConversationState(phone)
      await sendWhatsAppMessage(phone, '❌ Cancelled. Type *register* to start a new listing, or *help* for options.')
      continue
    }

    // Global (re)start registration: works in any state, including after a
    // previous submission, so "register another business" never dead-ends.
    if (normalized === 'register' || normalized === 'register business' ||
        normalized === 'register another' || normalized === 'register another business' ||
        normalized === 'register another listing' || normalized === 'register_another' ||
        normalized === 'register_business') {
      await clearConversationState(phone)
      const { startRegistrationFlow } = await import('@/lib/bot-registration')
      await startRegistrationFlow(phone, { force: true })
      continue
    }

    // 2.5 CHECK CONVERSATION STATE FIRST - before any command routing
    // This prevents payment responses (EcoCash numbers, package selections)
    // from being interpreted as searches or bid commands
    const stateData = await getConversationState(phone)
    if (stateData) {
      const { state, context } = stateData

      // Route to onboarding/payment flow handlers based on state
      if (state === 'APPROVED_AWAITING_PACKAGE') {
        await handlePackageSelection(phone, text, context)
        continue
      }
      if (state === 'APPROVED_TRIAL_SELECTION') {
        await handleTrialSelectionState(phone, text, context)
        continue
      }
      if (state === 'AWAITING_ECOCASH_NUMBER') {
        await handleEcoCashNumber(phone, text, context)
        continue
      }
      if (state === 'PAYMENT_PENDING') {
        await handlePaymentPending(phone, text, context)
        continue
      }
      if (state === 'TRIAL_ACTIVE') {
        await handleTrialActiveState(phone, text, context)
        continue
      }
      if (state === 'TRIAL_EXPIRING') {
        await handleTrialExpiringState(phone, text, context)
        continue
      }
      if (state === 'TRIAL_EXPIRED') {
        await handleTrialExpiredState(phone, text, context)
        continue
      }
      if (state === 'REJECTED') {
        await handleRejectedFlow(phone, text, context)
        continue
      }
      if (state.startsWith('REGISTRATION_')) {
        // REGISTRATION_FLOW_ACTIVE is normally advanced by the Flow endpoint,
        // but if the Flow was not published/launched or the user replies in
        // chat, handleRegistrationMessage falls back to the image-first path
        // instead of leaving them stuck or jumping to question 1.
        logOnboarding('registration_state_message', {
          phone: maskPhone(phone),
          state,
          step: context.step || null,
        })
        await handleRegistrationMessage(phone, text, context)
        continue
      }
      if (state === 'ACTIVE') {
        // Business is active - allow normal commands but log for analytics
        // Fall through to normal command handling
      }
      if (state === 'AWAITING_ADMIN_REVIEW' || state === 'LISTING_SUBMITTED') {
        // Listing is in review: don't leave the user with silence. Help still
        // opens the full menu; everything else points at the actions that work
        // while they wait (register/cancel are handled globally above).
        if (normalized === 'help' || normalized === 'menu') {
          await handleHelpCommand(phone)
          continue
        }
        await sendWhatsAppMessage(
          phone,
          `⏳ Your listing${context.businessName ? ` "${context.businessName}"` : ''} is awaiting admin review.\n\n` +
            `You can type *register* to add another business, or *help* for other options.`
        )
        continue
      }
      // For other waiting states - just log, don't process commands
    }

    // 3. Route commands (only if no active onboarding/payment state intercepting)
    // Check if we should process normal commands
    const shouldProcessCommands = !stateData ||
      ['ACTIVE', 'REJECTED', 'CANCELLED', 'PAYMENT_FAILED', 'EXPIRED'].includes(stateData.state)

    if (shouldProcessCommands) {
      const lowerText = text.toLowerCase()

      // Help and menu commands - show the new interactive help menu
      if (lowerText === 'help' || lowerText === 'menu') {
        await handleHelpCommand(phone)
      } else if (lowerText === 'register' || lowerText === 'register business') {
        await startRegistrationFlow(phone)
        continue
      }
      // Help-related interactive selections from buttons/lists
      else if (lowerText.startsWith('help_') || lowerText.startsWith('bid_cat_') ||
               lowerText.startsWith('bid_city_') || lowerText.startsWith('bid_amt_') ||
               lowerText.startsWith('bid_nationwide_')) {
        // Route help selections to the help router
        if (lowerText.startsWith('help_')) {
          await routeHelpSelection(phone, text)
          continue
        }
        // Bid callbacks are handled below
      }

      // Top-level cancel: nothing is in progress, so don't let it fall through
      // to a search or an unknown-command path.
      if (lowerText === 'cancel') {
        await sendWhatsAppMessage(phone, 'Nothing to cancel right now. Type *help* to see what you can do, or just tell me what you are looking for.')
        continue
      }

      // Bid commands
      if (lowerText === 'bid' || lowerText.startsWith('bid ')) {
        await handleBidCommand(phone, text)
      } else if (lowerText === 'ranking' || lowerText === 'my ranking') {
        await handleRankingCommand(phone)
      } else if (lowerText === 'my bids') {
        await handleMyBidsCommand(phone)
      } else if (lowerText === 'outbid') {
        await handleOutbidCommand(phone)
      } else if (lowerText.startsWith('bid_cat_')) {
        await handleBidCategorySelection(phone, text)
      } else if (lowerText.startsWith('bid_city_')) {
        await handleBidCitySelection(phone, text)
      } else if (lowerText.startsWith('bid_nationwide_')) {
        const { handleBidNationwideSelection } = await import('@/lib/bot-bidding')
        await handleBidNationwideSelection(phone, text)
      } else if (lowerText.startsWith('bid_amt_')) {
        // Format: bid_amt_1.50
        const amountStr = text.replace('bid_amt_', '')
        const amount = parseFloat(amountStr)
        if (!isNaN(amount)) {
          // Confirm step re-validates pricing; include the scope tokens so the
          // exact (category, city) is honored.
          await sendWhatsAppMessage(phone, `To confirm your bid of $${amount.toFixed(2)} (one-time), reply with:\n\`confirm ${amount.toFixed(2)} <your-ecocash-phone> <category> [in <city> | nationwide]\`\n\nExample: \`confirm ${amount.toFixed(2)} 0771234567 plumbing in Harare\``)
        }
      } else if (lowerText.startsWith('confirm ')) {
        await handleBidConfirm(phone, text)
      } else if (
        lowerText === 'add' || lowerText.startsWith('add ') ||
        lowerText === 'product' || lowerText.startsWith('product ') ||
        lowerText === 'item' || lowerText.startsWith('item ')
      ) {
        const { handleAddProductCommand } = await import('@/lib/bot-products')
        await handleAddProductCommand(phone, text)
      } else if (looksLikeBusinessListing(text)) {
        // A pasted business description should start registration + extraction
        // instead of being ignored or treated as a search.
        await startRegistrationFlow(phone, { force: true, stashedText: text })
      }
      // Existing commands will be handled by the external bot
    }
  }
}

/**
 * Handle interactive message replies (button_reply, list_reply)
 * Routes based on reply ID to the appropriate handler
 */
async function handleInteractiveReply(phone: string, replyId: string, replyTitle?: string) {
  const lower = replyId.toLowerCase().trim()

  // Help menu selections
  if (lower.startsWith('help_')) {
    await routeHelpSelection(phone, replyId)
    return
  }

  // Registration plan choice / upload / skip / proceed / edit buttons.
  // These IDs are the only way the image-first step and manual fallback are
  // invoked; before this they fell through to "unknown interactive reply".
  if (lower.startsWith('reg_')) {
    const stateData = await getConversationState(phone)
    logOnboarding('registration_button', {
      phone: maskPhone(phone),
      button: lower,
      state: stateData?.state || 'none',
    })

    if (lower === 'reg_plan_trial' || lower === 'reg_plan_paid') {
      await chooseRegistrationPlan(phone, lower)
      return
    }

    if (!stateData || !stateData.state.startsWith('REGISTRATION_')) {
      // Stale button from an expired session: restart at the plan choice
      // instead of silently dropping the reply.
      await startRegistrationFlow(phone, { force: true })
      return
    }

    await handleRegistrationMessage(phone, lower, stateData.context)
    return
  }

  // Trial or package selection for payment flow
  if (lower.startsWith('trial_') || lower.startsWith('pkg_')) {
    const stateData = await getConversationState(phone)
    if (stateData?.state === 'APPROVED_TRIAL_SELECTION') {
      if (lower === 'trial_free' || lower === 'trial_start') {
        await handleTrialSelection(phone, stateData.context)
      } else {
        // Convert pkg_1m -> 1m, etc.
        const planKey = lower.replace('pkg_', '')
        await handlePackageSelection(phone, planKey, stateData.context)
      }
    } else if (stateData?.state === 'APPROVED_AWAITING_PACKAGE') {
      const planKey = lower.replace('pkg_', '')
      await handlePackageSelection(phone, planKey, stateData.context)
    }
    return
  }

  // Bid-related interactive selections
  if (lower.startsWith('bid_cat_') || lower.startsWith('bid_city_') || lower.startsWith('bid_amt_') || lower.startsWith('bid_nationwide_')) {
    const stateData = await getConversationState(phone)
    if (stateData) {
      // Route to bid handlers - these will need to handle both text and interactive
      const { handleBidCategorySelection, handleBidCitySelection, handleBidAmount, handleBidNationwideSelection } = await import('@/lib/bot-bidding')
      if (lower.startsWith('bid_cat_')) {
        await handleBidCategorySelection(phone, replyId)
      } else if (lower.startsWith('bid_city_')) {
        await handleBidCitySelection(phone, replyId)
      } else if (lower.startsWith('bid_nationwide_')) {
        await handleBidNationwideSelection(phone, replyId)
      } else if (lower.startsWith('bid_amt_')) {
        // New ids carry the full scope: bid_amt_<amount>__<category>__<city>
        // (empty city = nationwide); custom prompts the confirm format.
        if (lower.startsWith('bid_amt_custom')) {
          const parts = lower.slice('bid_amt_custom'.length).split('__')
          const category = (parts[1] || '').trim()
          const city = (parts[2] || '').replace(/_/g, ' ').trim()
          await sendWhatsAppMessage(
            phone,
            category
              ? `Type the amount, then confirm in this format:\n\`confirm <amount> <ecocash-number> ${category}${city ? ` in ${city}` : ' nationwide'}\``
              : 'Reply with: `confirm <amount> <phone> <category> [in <city> | nationwide]`'
          )
        } else {
          const m = lower.match(/^bid_amt_([\d.]+)__([\s\S]+?)__([\s\S]*)$/)
          if (m) {
            const { data: biz } = await getSupabase().from('businesses').select('id').eq('phone', phone).maybeSingle()
            if (biz) {
              const { handleBidAmount } = await import('@/lib/bot-bidding')
              await handleBidAmount(phone, biz.id, m[2].trim(), m[3].replace(/_/g, ' ').trim(), parseFloat(m[1]))
            } else {
              await sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with *register*.')
            }
            return
          }
          // Legacy id: bid_amt_<amount> — scope came from conversation state.
          const context = stateData.context || {}
          const businessId = context.businessId
          const category = context.bidCategory
          const city = context.bidCity
          const amount = parseFloat(replyId.replace('bid_amt_', ''))
          if (businessId && category && typeof city === 'string' && !isNaN(amount)) {
            const { handleBidAmount } = await import('@/lib/bot-bidding')
            await handleBidAmount(phone, businessId, category, city, amount)
          }
        }
      }
    }
    return
  }

  // Registration type selection from help menu
  if (lower === 'register' || lower === 'register_another' || lower === 'register_business') {
    await startRegistrationFlow(phone)
    return
  }

  // Unknown interactive reply - log but don't crash
  console.warn('[webhook] Unknown interactive reply:', replyId, 'from', phone)
}

async function handleRankingCommand(phone: string) {
  const supabase = getSupabase()

  // Find business by owner's phone
  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, business_id, category, city, is_remote')
    .eq('phone', phone)
    .maybeSingle()

  if (!business) {
    await sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with `register`.')
    return
  }

  const categories = business.category || []
  if (categories.length === 0) {
    await sendWhatsAppMessage(phone, 'Your listing has no categories. Add categories via the portal to bid.')
    return
  }

  // For each category, get current #1 fee
  let response = `*Your Ranking Status* 📊\nBusiness: *${business.name}* (${business.business_id})\n\n`

  for (const cat of categories) {
    const city = business.is_remote ? '(nationwide)' : business.city || 'N/A'

    const { data: spot } = await supabase
      .from('rank_spots')
      .select('monthly_fee, business_id, period_end')
      .eq('category', cat)
      .eq('city', business.city || '')
      .eq('position', 1)
      .eq('status', 'active')
      .gte('period_end', getHarareStartOfDay().slice(0, 10))
      .order('period_start', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (spot) {
      const isMine = spot.business_id === business.id
      response += `*${cat}* ${city}\n`
      response += `#1 fee: $${Number(spot.monthly_fee).toFixed(2)} (one-time) ${isMine ? '👑 YOU' : ''}\n`
      response += `Until: ${formatHarareDate(spot.period_end)}\n\n`
    } else {
      response += `*${cat}* ${city}\n`
      response += `#1 spot: OPEN (min bid $0.10)\n\n`
    }
  }

  response += 'Type `bid` to start bidding, or `bid <category> <city> <amount>` for a quick bid.'

  await sendWhatsAppMessage(phone, response)
}

/**
 * ONBOARDING FLOW HANDLERS
 * ==========================
 * These handle the 5-stage sequential flow:
 * 1. LISTING_SUBMITTED -> AWAITING_ADMIN_REVIEW (admin action)
 * 2. AWAITING_ADMIN_REVIEW -> APPROVED_AWAITING_PACKAGE (admin approves, sends package list)
 * 3. APPROVED_AWAITING_PACKAGE -> AWAITING_ECOCASH_NUMBER (user selects package)
 * 4. AWAITING_ECOCASH_NUMBER -> PAYMENT_PENDING (user provides EcoCash, payment initiated)
 * 5. PAYMENT_PENDING -> ACTIVE (webhook confirms payment, activates)
 *
 * Terminal states: REJECTED, CANCELLED, PAYMENT_FAILED, EXPIRED
 */

// Prices come from types/index.ts (the single authoritative PLAN_CONFIG).
// Never declare a second price table here.

async function handlePackageSelection(phone: string, text: string, context: any) {
  const lower = text.toLowerCase().trim()

  // Handle package selection: "1m", "6m", "12m" or "1", "2", "3"
  let selectedPlan: PlanType | null = null

  if (lower === '1m' || lower === '1' || lower === 'one') selectedPlan = '1m'
  else if (lower === '6m' || lower === '6' || lower === 'six') selectedPlan = '6m'
  else if (lower === '12m' || lower === '12' || lower === 'twelve') selectedPlan = '12m'

  if (selectedPlan) {
    const plan = PLAN_CONFIG[selectedPlan]
    const { getPaymentSettings } = await import('@/lib/bot-pricing')
    const ps = await getPaymentSettings()
    const planPrice = ps.business[selectedPlan] ?? plan.price
    logOnboarding('payment_plan_selected', {
      phone: maskPhone(phone),
      plan: selectedPlan,
      amount: planPrice,
    })

    // Store selected package and prompt for EcoCash number
    await updateConversationContext(phone, { selectedPackage: selectedPlan })
    await setConversationState(phone, 'AWAITING_ECOCASH_NUMBER', { ...context, selectedPackage: selectedPlan })

    await sendWhatsAppMessage(
      phone,
      `✅ *Package Selected: ${plan.label} — USD ${formatUsd(planPrice)}*\n\n` +
      `Now please provide your *EcoCash number* (must be an Econet number starting with 077, 078, or 073) to proceed with payment.\n\n` +
      `Example: 0771234567`
    )
    return
  }

  // If not a valid selection, re-show the package list
  await sendPackageSelectionList(phone, context)
}

async function sendPackageSelectionList(phone: string, context: any): Promise<boolean> {
  const businessName = context.businessName || 'your business'

  // Needed so the pkg_* button reply is accepted during renewal as well as
  // the first approval.
  await setConversationState(phone, 'APPROVED_AWAITING_PACKAGE', context)

  // Prices come from admin settings when overridden (falls back to PLAN_CONFIG).
  const { getPaymentSettings } = await import('@/lib/bot-pricing')
  const ps = await getPaymentSettings()
  const rows = Object.entries(PLAN_CONFIG).map(([key, plan]) => ({
    id: `pkg_${key}`,
    title: `${plan.label} — ${formatUsd(ps.business[key as keyof typeof ps.business] ?? plan.price)}`,
    description: `${plan.days} days of verified listing`,
  }))

  return sendInteractiveList(
    phone,
    `📦 *Choose a Plan for ${businessName}*\n\nSelect a subscription plan to activate your listing:`,
    rows,
    'Choose Plan'
  )
}

/**
 * Handle trial selection from APPROVED_TRIAL_SELECTION state.
 * Activation is delegated to the single trial helper, which enforces
 * "approved + published first" and "one trial per business".
 */
async function handleTrialSelection(phone: string, context: any) {
  const businessId = context.businessId

  if (!businessId) {
    await sendWhatsAppMessage(phone, '❌ Session error: business ID missing. Please contact support.')
    return
  }

  // Publication is the admin's approval (verified=true). We deliberately do
  // not set it here: the trial must start at publication, not at selection.
  const result = await startTrialForBusiness(String(businessId))

  if (!result.ok || !result.trialExpiresAt) {
    logOnboarding('trial_activation_blocked', {
      phone: maskPhone(phone),
      businessId,
      error: result.error,
    })
    await sendWhatsAppMessage(
      phone,
      `❌ ${result.error || 'Could not activate the trial.'}\n\n` +
        `You can still activate with a paid plan by typing *payment*.`
    )
    return
  }

  await setConversationState(phone, 'TRIAL_ACTIVE', {
    ...context,
    trialActivatedAt: new Date().toISOString(),
    trialExpiresAt: result.trialExpiresAt,
    subscriptionType: 'trial',
  })

  await sendWhatsAppMessage(
    phone,
    `🎉 *${TRIAL_PLAN_LABEL} activated!*\n\n` +
      `Your business *${context.businessName}* is now live on WA Directory!\n\n` +
      `📅 Trial period: ${new Date().toISOString().slice(0, 10)} to ${result.trialExpiresAt.slice(0, 10)}\n\n` +
      `No payment is required and you will not be charged automatically. ` +
      `We will remind you 7 days and 3 days before it ends.\n\n` +
      `• Profile: ${SITE_URL}/business/${context.businessSlug || context.businessName}\n\n` +
      `Reply *help* anytime.`
  )
}

/**
 * Handle text messages during trial selection state.
 */
async function handleTrialSelectionState(phone: string, text: string, context: any) {
  const lower = text.toLowerCase().trim()

  if (lower === 'trial' || lower === 'free' || lower === 'accept' || lower === 'yes') {
    await handleTrialSelection(phone, context)
    return
  }

  if (lower === 'cancel' || lower === 'payment' || lower === 'paid') {
    await sendPackageSelectionList(phone, context)
    return
  }

  const planMap: Record<string, PlanType> = {
    '1': '1m',
    '1m': '1m',
    'one': '1m',
    '6': '6m',
    '6m': '6m',
    'six': '6m',
    '12': '12m',
    '12m': '12m',
    'twelve': '12m',
  }
  const planKey = planMap[lower]
  if (planKey) {
    await handlePackageSelection(phone, planKey, context)
    return
  }

  await sendWhatsAppMessage(
    phone,
    `Reply with:\n` +
      `• *trial* — Start your ${TRIAL_PLAN_LABEL} (no payment)\n` +
      `• *1* or *1m* — Pay ${formatUsd(PLAN_CONFIG['1m'].price)} for 1 month\n` +
      `• *6* or *6m* — Pay ${formatUsd(PLAN_CONFIG['6m'].price)} for 6 months\n` +
      `• *12* or *12m* — Pay ${formatUsd(PLAN_CONFIG['12m'].price)} for 12 months`
  )
}

/**
 * Handle messages during active trial period.
 */
async function handleTrialActiveState(phone: string, text: string, context: any) {
  const lower = text.toLowerCase().trim()

  if (lower === 'help' || lower === 'menu') {
    await sendTrialHelpMessage(phone, context)
    return
  }

  if (lower === 'renew' || lower === 'pay' || lower === 'upgrade') {
    await sendPackageSelectionList(phone, context)
    return
  }

  if (lower === 'paid' || lower === 'subscription') {
    await sendTrialStatusMessage(phone, context)
    return
  }

  // For active trial, allow normal business commands
  // Just acknowledge and provide help
  await sendWhatsAppMessage(
    phone,
    `Your 90-day free trial is active until *${context.trialExpiresAt?.slice(0, 10) || 'TBD'}*.\n\n` +
    `Type *paid* for subscription status, or *help* for commands.`
  )
}

/**
 * Handle messages during trial expiry (within 3 days).
 */
async function handleTrialExpiringState(phone: string, text: string, context: any) {
  const lower = text.toLowerCase().trim()
  if (lower === 'renew' || lower === 'pay' || lower === 'upgrade' || lower === 'paid') {
    await sendPackageSelectionList(phone, context)
    return
  }

  await sendWhatsAppMessage(
    phone,
    `⏳ *Trial Expiring Soon*\n\n` +
    `Your 90-day free trial expires in 3 days.\n\n` +
    `Type *paid* to renew now or *help* to see options.`
  )
}

/**
 * Handle messages after trial has expired.
 */
async function handleTrialExpiredState(phone: string, text: string, context: any) {
  const lower = text.toLowerCase().trim()
  if (lower === 'renew' || lower === 'pay' || lower === 'upgrade' || lower === 'paid') {
    await sendPackageSelectionList(phone, context)
    return
  }

  await sendWhatsAppMessage(
    phone,
    `⏰ *Trial Expired*\n\n` +
    `Your 90-day free trial has ended.\n\n` +
    `Your listing is now inactive.\n\n` +
    `Type *paid* to renew your subscription and go live again.\n\n` +
    `Contact support if you need assistance.`
  )
}

/**
 * Send help message for trial businesses.
 */
async function sendTrialHelpMessage(phone: string, context: any) {
  const daysRem = context.trialExpiresAt
    ? Math.ceil((new Date(context.trialExpiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : 0

  await sendWhatsAppMessage(
    phone,
    `🤖 *WA Directory Help*\n\n` +
    `📊 Trial ends in ${daysRem > 0 ? `${daysRem} days` : 'soon'}\n\n` +
    `*Commands:*\n` +
    `• *paid* — Check subscription status\n` +
    `• *pay* — Renew subscription\n` +
    `• *help* — This menu\n\n` +
    `Your listing: ${SITE_URL}/business/${context.businessSlug || context.businessName || 'your-listing'}`
  )
}

/**
 * Send trial status message.
 */
async function sendTrialStatusMessage(phone: string, context: any) {
  const daysRem = context.trialExpiresAt
    ? Math.ceil((new Date(context.trialExpiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : 0

  await sendWhatsAppMessage(
    phone,
    `📊 *Subscription Status*\n\n` +
    `Type: FREE TRIAL\n` +
    `Expires: ${context.trialExpiresAt?.slice(0, 10)}\n` +
    `Days remaining: ${daysRem > 0 ? `${daysRem} days` : 'Expired'}\n\n` +
    `When trial ends, renew with \`pay\` for your preferred plan.`
  )
}

async function handleEcoCashNumber(phone: string, text: string, context: any) {
  const cleaned = text.replace(/[^0-9]/g, '')

  // Validate Zimbabwe mobile number format
  if (!cleaned.match(/^(?:263|0)?(77|78|73)\d{7}$/)) {
    await sendWhatsAppMessage(
      phone,
      '❌ *Invalid EcoCash Number*\n\n' +
      'Please enter a valid Econet number (starts with 077, 078, or 073).\n\n' +
      'Example: 0771234567 or 263771234567'
    )
    return
  }

  // Normalize to international format (263XXXXXXXXX)
  let normalized = cleaned
  if (normalized.startsWith('0')) {
    normalized = '263' + normalized.slice(1)
  } else if (!normalized.startsWith('263')) {
    normalized = '263' + normalized
  }

  // Verify it's an Econet number (for EcoCash)
  const prefix = normalized.slice(3, 5)
  if (!['77', '78', '73'].includes(prefix)) {
    await sendWhatsAppMessage(
      phone,
      '❌ *EcoCash requires an Econet number*\n\n' +
      'Please provide a number starting with 077, 078, or 073.\n\n' +
      'Other networks (NetOne, Telecel) are not supported for EcoCash payments.'
    )
    return
  }

  // Store EcoCash number and initiate payment
  const selectedPlan = context.selectedPackage as PlanType
  if (!selectedPlan) {
    await sendWhatsAppMessage(phone, '❌ Session error: no package selected. Please start over.')
    await setConversationState(phone, 'APPROVED_AWAITING_PACKAGE', context)
    await sendPackageSelectionList(phone, context)
    return
  }

  // Charging can be switched off in Admin → Settings; the directory is free
  // then, so never open an EcoCash prompt.
  if (!(await pricingEnabled())) {
    await sendWhatsAppMessage(
      phone,
      '💚 *Listing is free right now* — there is no payment to make.\n\n' +
        'Our team will continue with your listing. Type *help* if you need anything.'
    )
    return
  }

  const pricing = await getPricing()
  const plan = PLAN_CONFIG[selectedPlan]
  const amount = pricing.business[selectedPlan]
  const businessId = context.businessId || context.listingId

  if (!businessId) {
    await sendWhatsAppMessage(phone, '❌ Session error: business ID missing. Please contact support.')
    return
  }

  // Import paynow dynamically to avoid circular deps
  const { initiateEcoCashPayment } = await import('@/lib/paynow')

  const supabase = getSupabase()

  // Create or get subscription record
  let subscriptionId = context.subscriptionId
  if (!subscriptionId) {
    const { data: sub, error } = await supabase
      .from('listing_subscriptions')
      .insert({
        business_id: businessId,
        plan: selectedPlan,
        amount,
        status: 'pending',
        payment_method: 'ecocash',
        paynow_reference: `LISTING-${businessId}-${Date.now()}`,
      })
      .select('id')
      .single()

    if (error || !sub) {
      console.error('[webhook] Failed to create subscription:', error)
      await sendWhatsAppMessage(phone, '❌ Failed to create payment record. Please try again.')
      return
    }
    subscriptionId = sub.id
    await updateConversationContext(phone, { subscriptionId })
  } else {
    // Reuse the pending row but correct it to the paid plan. Without this, a
    // row created with the $0 trial request could be paid for and still store
    // USD $0, so the receipt and the record would disagree.
    const { error: updateError } = await supabase
      .from('listing_subscriptions')
      .update({
        plan: selectedPlan,
        amount,
        status: 'pending',
        payment_method: 'ecocash',
        is_trial: false,
        trial_eligible: false,
        trial_status: 'converted',
      })
      .eq('id', subscriptionId)

    if (updateError) {
      console.error('[webhook] Failed to update subscription:', updateError)
      await sendWhatsAppMessage(phone, '❌ Failed to prepare the payment record. Please try again.')
      return
    }
  }

  // The displayed amount, the Paynow request and the stored subscription row
  // all use this same plan.price value.
  logOnboarding('payment_amount_calculated', {
    phone: maskPhone(phone),
    plan: selectedPlan,
    amount,
    subscriptionId,
  })

  // Initiate EcoCash payment
  const paynowRef = `LISTING-${subscriptionId}`
  const result = await initiateEcoCashPayment({
    phone: normalized,
    amount: amount,
    reference: paynowRef,
    additionalInfo: `WA Directory - ${plan.label} subscription for ${context.businessName || 'your business'}`,
  })

  if (!result.ok) {
    await sendWhatsAppMessage(
      phone,
      `❌ *Payment Initiation Failed*\n\n${result.error || 'Could not start EcoCash payment. Please try again.'}`
    )
    await setConversationState(phone, 'PAYMENT_FAILED', { ...context, lastError: result.error })
    return
  }

  // Update state to PAYMENT_PENDING with paynow details
  await setConversationState(phone, 'PAYMENT_PENDING', {
    ...context,
    ecocashNumber: normalized,
    paynowReference: paynowRef,
    paynowPollUrl: result.pollUrl,
  })

  await sendWhatsAppMessage(
    phone,
    `✅ *EcoCash Payment Initiated*\n\n` +
    `A payment request for *$${amount.toFixed(2)}* has been sent to *${formatPhone(normalized)}*.\n\n` +
    `Action Required:\n` +
    `1. Check your phone for the EcoCash prompt\n` +
    `2. Enter your EcoCash PIN to authorize\n` +
    `3. You'll receive a confirmation SMS\n\n` +
    `⏳ This will complete automatically. Do not send another number.\n\n` +
    `*Reference:* ${paynowRef}`
  )
}

function formatPhone(num: string): string {
  if (num.startsWith('263')) {
    return `+263 ${num.slice(3).replace(/(\d{3})(?=\d)/g, '$1 ')}`
  }
  return num
}

async function handlePaymentPending(phone: string, text: string, context: any) {
  // User might be asking for status or there's a delay
  const lower = text.toLowerCase().trim()

  if (lower === 'status' || lower === 'check' || lower === 'pending') {
    await sendWhatsAppMessage(
      phone,
      `⏳ *Payment Still Pending*\n\n` +
      `Your EcoCash payment is being processed. This usually takes 1-2 minutes.\n\n` +
      `Reference: ${context.paynowReference || 'N/A'}\n\n` +
      `If you authorized the payment but it's not completing, type *retry* or wait a moment.`
    )
    return
  }

  if (lower === 'retry' || lower === 'resend') {
    // Re-initiate payment
    await handleEcoCashNumber(phone, context.ecocashNumber || '', context)
    return
  }

  // Default: remind them payment is pending
  await sendWhatsAppMessage(
    phone,
    `⏳ Your payment is still processing. Please wait for the EcoCash confirmation SMS.\n\n` +
    `Type *status* to check, or *retry* to resend the payment prompt.`
  )
}

async function handleRejectedFlow(phone: string, text: string, context: any) {
  const lower = text.toLowerCase().trim()
  const reason = context.rejectionReason || 'No reason provided'

  if (lower === 'resubmit' || lower === 'retry' || lower === 'again') {
    // Clear state and let them start fresh
    await clearConversationState(phone)
    await sendWhatsAppMessage(
      phone,
      `🔄 *Resubmit Your Listing*\n\n` +
      `Your previous listing was rejected: ${reason}\n\n` +
      `To submit a new listing, send *register* and follow the prompts.`
    )
    return
  }

  await sendWhatsAppMessage(
    phone,
    `❌ *Listing Rejected*\n\n` +
    `Reason: ${reason}\n\n` +
    `You can:\n` +
    `• Type *resubmit* to start a new listing\n` +
    `• Contact support if you believe this was an error`
  )
}

// Export for admin approval trigger
export async function notifyAdminApproval(
  businessId: string,
  adminNote?: string,
  offerTrial: boolean = false
) {
  const { getSupabaseAdmin } = await import('@/lib/supabase-server')
  const { sendWhatsAppMessage, sendInteractiveList } = await import('@/lib/whatsapp')
  const { setConversationState, updateConversationContext } = await import('@/lib/bot-state')

  const supabase = getSupabaseAdmin()

  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, phone, phone_type, slug, username, category, city, email')
    .eq('id', businessId)
    .single()

  if (!business) return false
  const phone = business.phone || ''
  const hasWhatsApp = business.phone_type !== 'voice' && !!phone

  // Businesses without a WhatsApp number (no Econet/NetOne/Telecel line) cannot
  // be reached on WhatsApp: after verification, forward their details to the
  // admin so a human can follow up instead of trying to message a dead number.
  if (!hasWhatsApp) {
    const adminPhone = process.env.ADMIN_WHATSAPP
    if (adminPhone) {
      const { sendWhatsAppMessage } = await import('@/lib/whatsapp')
      await sendWhatsAppMessage(
        adminPhone,
        [
          '📋 *Verified listing has no WhatsApp number*',
          '',
          `Name: ${business.name}`,
          `ID: ${business.id}`,
          `Category: ${Array.isArray(business.category) ? business.category.join(', ') : business.category}`,
          `City: ${business.city || '—'}`,
          `Phone: ${phone || '— (none)'}`,
          ...(business.email ? [`Email: ${business.email}`] : []),
          `Profile: ${SITE_URL}/business/${business.slug || business.id}`,
        ].join('\n')
      ).catch(() => {})
    }
  }

  if (!phone) return false
  // The profile link in the approval messages uses the listing's short link.
  const profileLink = await businessProfileLink(supabase, {
    id: business.id,
    slug: business.slug,
    username: business.username,
  })

  // Approval publishes the listing. Payment/trial activation comes next.
  await supabase
    .from('businesses')
    .update({ verified: true, payment_status: 'pending', admin_note: adminNote })
    .eq('id', businessId)

  logOnboarding('admin_approved_listing', {
    phone: maskPhone(phone),
    businessId,
  })

  // Reuse the subscription row already created at submission/request time.
  // Never insert a second row for the same onboarding.
  const { data: existingRows } = await supabase
    .from('listing_subscriptions')
    .select('id, trial_status, trial_requested_at, trial_activated_at')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(1)
  const existingSub = existingRows?.[0]

  // A trial chosen during registration is now fulfilled: approval is the
  // publication event, so the 90 days start here, not at submission.
  if (existingSub?.trial_status === 'requested' && !existingSub.trial_activated_at) {
    const activated = await startTrialForBusiness(String(businessId), { adminOverride: true })
    if (activated.ok && activated.trialExpiresAt) {
      await setConversationState(phone, 'TRIAL_ACTIVE', {
        businessId: business.id,
        businessName: business.name,
        businessSlug: business.slug || business.username || '',
        category: business.category?.[0],
        city: business.city,
        trialActivatedAt: new Date().toISOString(),
        trialExpiresAt: activated.trialExpiresAt,
        subscriptionType: 'trial',
      })
      const trialBody =
        `🎉 *Your listing is approved and live!*\n\n` +
        `*${business.name}* is now published on WA Directory.\n\n` +
        `🆓 *${TRIAL_PLAN_LABEL} started on approval.*\n` +
        `📅 ${new Date().toISOString().slice(0, 10)} → ${activated.trialExpiresAt.slice(0, 10)} (90 days)\n\n` +
        `No payment is required and you will not be charged automatically. ` +
        `We will remind you 7 days and 3 days before it ends.\n\n` +
        `Profile: ${profileLink}`
      const trialSent = await sendWhatsAppMessage(phone, trialBody)

      await recordVerification({
        businessId: business.id,
        businessName: business.name,
        phone,
        action: 'trial_activated',
        actor: 'dashboard',
        reason: adminNote || 'Trial fulfilled on approval',
        trialExpiresAt: activated.trialExpiresAt,
        notify: {
          channel: 'text',
          ok: trialSent,
          to: phone,
          body: trialBody,
          error: trialSent ? '' : 'Meta did not accept the approval message (24h window closed or send failure).',
        },
      })
      return true
    }

    logOnboarding('trial_activation_failed_on_approval', {
      phone: maskPhone(phone),
      businessId,
      error: activated.error,
    })
  }

  const trialCheck = await isTrialEligible(String(businessId))
  const isEligibleForTrial = offerTrial || trialCheck.eligible

  const subValues = isEligibleForTrial
    ? { status: 'pending', amount: 0, plan: '1m', trial_eligible: true, trial_status: 'none', is_trial: false }
    : { status: 'pending', amount: PLAN_CONFIG['1m'].price, plan: '1m', trial_eligible: false, trial_status: 'none', is_trial: false }

  const { data: subRecord } = existingSub
    ? await supabase
        .from('listing_subscriptions')
        .update(subValues)
        .eq('id', existingSub.id)
        .select('id')
        .single()
    : await supabase
        .from('listing_subscriptions')
        .insert({ business_id: businessId, ...subValues })
        .select('id')
        .single()

  // Set conversation state - include trial_offered flag
  await setConversationState(phone, 'APPROVED_TRIAL_SELECTION', {
    businessId: business.id,
    businessName: business.name,
    businessSlug: business.slug || business.username || '',
    category: business.category?.[0],
    city: business.city,
    trialOffered: isEligibleForTrial,
    subscriptionId: subRecord?.id,
  })

  // Send trial vs payment selection
  const selectionSent = await sendTrialOrPackageSelection(phone, {
    businessName: business.name,
    trialOffered: isEligibleForTrial,
  })

  // Approval is the verification event; the exact selection text lives in the
  // chat transcript, so the trail links the two rather than duplicating it.
  // `ok` is the real send result — claiming success here is what hid owners
  // who were never actually told to choose a plan.
  await recordVerification({
    businessId: business.id,
    businessName: business.name,
    phone,
    action: 'approved',
    actor: 'dashboard',
    reason: adminNote || '',
    notify: {
      channel: 'text',
      ok: selectionSent,
      to: phone,
      body: `🎉 Welcome, ${business.name}! Your listing is verified. Choose how to activate: ${
        isEligibleForTrial ? 'free trial or a paid package' : 'a paid package'
      }.`,
      error: selectionSent ? '' : 'Meta did not accept the activation-choice message (24h window closed or send failure).',
    },
  })

  // Send category-specific educational image after verification confirmation
  const { sendCategoryEducationalImage } = await import('@/lib/category-education')
  await sendCategoryEducationalImage(phone, business.category).catch(() => {})

  return true
}

/**
 * Send trial or package selection to the business owner.
 * Shows free trial option if eligible, otherwise shows package selection.
 */
async function sendTrialOrPackageSelection(
  phone: string,
  context: { businessName: string; trialOffered: boolean }
): Promise<boolean> {
  const { sendInteractiveList } = await import('@/lib/whatsapp')

  const businessName = context.businessName
  const monthly = PLAN_CONFIG['1m'].price

  if (context.trialOffered) {
    // Prices are generated from the one PLAN_CONFIG table.
    const rows = [
      {
        id: 'trial_free',
        title: TRIAL_PLAN_LABEL,
        description: '90 days free — starts on approval, no auto-charge',
      },
      ...Object.entries(PLAN_CONFIG).map(([key, plan]) => ({
        id: `pkg_${key}`,
        title: `${plan.label} — ${formatUsd(plan.price)}`,
        description:
          key === '1m'
            ? `USD ${formatUsd(plan.price)}/month, cancel anytime`
            : `Save ${formatUsd(monthly * plan.months - plan.price)} with this plan`,
      })),
    ]

    return sendInteractiveList(
      phone,
      `🎉 *Welcome, ${businessName}!*\n\nYour listing is verified. Choose how to activate:`,
      rows,
      'Activate Listing'
    )
  }
  // Not eligible for trial - show package selection only
  return sendPackageSelectionList(phone, { businessName })
}

/**
 * Activate a trial for a business.
 */
export async function notifyTrialActivation(
  businessId: string,
  adminNote?: string
): Promise<boolean> {
  const { getSupabaseAdmin } = await import('@/lib/supabase-server')
  const { sendWhatsAppMessage } = await import('@/lib/whatsapp')
  const { setConversationState } = await import('@/lib/bot-state')

  const result = await startTrialForBusiness(businessId, { adminOverride: true })
  if (!result.ok || !result.business || !result.trialExpiresAt) {
    logOnboarding('trial_activation_failed', { businessId, error: result.error })
    return false
  }

  const business = result.business
  const phone = business.phone
  if (!phone) return false

  const supabase = getSupabaseAdmin()
  const profileLink = await businessProfileLink(supabase, {
    id: business.id,
    slug: business.slug,
    username: business.username,
  })
  await supabase
    .from('businesses')
    .update({ admin_note: adminNote || '90-day free trial activated' })
    .eq('id', businessId)

  await setConversationState(phone, 'TRIAL_ACTIVE', {
    businessId,
    businessName: business.name,
    category: undefined,
    trialActivatedAt: new Date().toISOString(),
    trialExpiresAt: result.trialExpiresAt,
    subscriptionType: 'trial',
  })

  const trialBody =
    `🎉 *${TRIAL_PLAN_LABEL} activated!*\n\n` +
    `Your business *${business.name}* is now live on WA Directory!\n\n` +
    `📅 Trial period: ${new Date().toISOString().slice(0, 10)} to ${result.trialExpiresAt.slice(0, 10)}\n\n` +
    `No payment required. At the end of 90 days, you'll receive a reminder to renew.\n\n` +
    `*Your links:*\n` +
    `• Profile: ${profileLink}\n` +
    `• QR codes: ${SITE_URL}/my-qr/${business.slug || business.username}\n\n` +
    `Reply *help* anytime.`
  const trialSent = await sendWhatsAppMessage(phone, trialBody)

  await recordVerification({
    businessId,
    businessName: business.name,
    phone,
    action: 'trial_activated',
    actor: 'dashboard',
    reason: adminNote || '90-day free trial activated',
    trialExpiresAt: result.trialExpiresAt,
    notify: {
      channel: 'text',
      ok: trialSent,
      to: phone,
      body: trialBody,
      error: trialSent ? '' : 'Meta did not accept the trial activation message (24h window closed or send failure).',
    },
  })

  return true
}

export async function notifyRejection(
  businessId: string,
  reason: string,
  action: 'rejected' | 'unverified' = 'rejected'
) {
  const { getSupabaseAdmin } = await import('@/lib/supabase-server')
  const { sendWhatsAppMessage } = await import('@/lib/whatsapp')
  const { setConversationState } = await import('@/lib/bot-state')

  const supabase = getSupabaseAdmin()

  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, phone')
    .eq('id', businessId)
    .single()

  if (!business?.phone) return false

  await supabase
    .from('businesses')
    .update({ verified: false, payment_status: 'rejected', rejection_reason: reason })
    .eq('id', businessId)

  await setConversationState(business.phone, 'REJECTED', {
    businessId: business.id,
    businessName: business.name,
    rejectionReason: reason,
  })

  const rejectionBody =
    `❌ *Listing Not Approved*\n\n` +
    `We couldn't approve your listing for *${business.name}* at this time.\n\n` +
    `Reason: ${reason}\n\n` +
    `You can type *resubmit* to submit a corrected listing, or contact support for help.`
  const rejectionSent = await sendWhatsAppMessage(business.phone, rejectionBody)

  await recordVerification({
    businessId: business.id,
    businessName: business.name,
    phone: business.phone,
    action,
    actor: 'dashboard',
    reason,
    notify: {
      channel: 'text',
      ok: rejectionSent,
      to: business.phone,
      body: rejectionBody,
      error: rejectionSent ? '' : 'Meta did not accept the notice (24h window closed or send failure).',
    },
  })

  return true
}