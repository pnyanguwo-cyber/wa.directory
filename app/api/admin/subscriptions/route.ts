import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getSupabase } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/admin-auth'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { activateListingSubscription } from '@/lib/listing-activation'
import { startTrialForBusiness } from '@/lib/trial-helpers'
import { adminGuard } from '@/lib/admin-auth'
import { SITE_URL } from '@/lib/site-url'
import { fetchBusinessesByIds } from '@/lib/business-select'
import { getLaunchAt } from '@/lib/launch'

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  const supabase = getSupabase()
  // After a launch reset, only rows created from that moment are shown.
  const launchAt = await getLaunchAt()

  // Premium subscriptions
  let subsQuery = supabase
    .from('subscriptions')
    .select('id, business_id, status, amount, started_at, expires_at, admin_note, created_at')
  if (launchAt) subsQuery = subsQuery.gte('created_at', launchAt)
  const { data: subs } = await subsQuery.order('created_at', { ascending: false }).limit(300)

  const ids = [...new Set((subs || []).map(s => s.business_id))]
  const businesses = await fetchBusinessesByIds(supabase, ids, 'id, name, slug, phone')

  const bizById = new Map((businesses || []).map(b => [b.id, b]))

  // Listing subscriptions — include plan + pro_assistance + Paynow bookkeeping
  // so the dashboard can show auto-confirmed vs manual at a glance.
  // Also include trial fields: trial_eligible, trial_activated_at, trial_expires_at,
  // trial_reminder_sent_7d, trial_reminder_sent_3d
  let listingQuery = supabase
    .from('listing_subscriptions')
    .select('id, business_id, status, amount, payer_phone, started_at, expires_at, renewal_notified_at, created_at, plan, pro_assistance, paynow_reference, paynow_paid_at, auto_confirmed_at, trial_eligible, trial_status, is_trial, trial_requested_at, trial_activated_at, trial_expires_at, trial_reminder_sent_7d, trial_reminder_sent_3d')
  if (launchAt) listingQuery = listingQuery.gte('created_at', launchAt)
  const { data: listingSubs } = await listingQuery.order('created_at', { ascending: false }).limit(300)

  const listingIds = [...new Set((listingSubs || []).map(s => s.business_id))]
  const listingBusinesses = await fetchBusinessesByIds(supabase, listingIds, 'id, name, slug, phone, business_id, username, city, payment_status')

  const listingBizById = new Map((listingBusinesses || []).map(b => [b.id, b]))

  // Support subscriptions
  let supportQuery = supabase
    .from('support_subscriptions')
    .select('id, biz_id, tier, price_usd, status, current_period_start, current_period_end, external_subscription_id, created_at, updated_at')
  if (launchAt) supportQuery = supportQuery.gte('created_at', launchAt)
  const { data: supportSubs } = await supportQuery.order('created_at', { ascending: false }).limit(300)

  const supportIds = [...new Set((supportSubs || []).map(s => s.biz_id))]
  const supportBusinesses = await fetchBusinessesByIds(supabase, supportIds, 'id, name, slug, phone, business_id, username, city, payment_status')

  const supportBizById = new Map((supportBusinesses || []).map(b => [b.id, b]))

  return NextResponse.json({
    launch_at: launchAt,
    subscriptions: (subs || []).map(s => ({ ...s, business: bizById.get(s.business_id) || null })),
    listingSubscriptions: (listingSubs || []).map(s => ({
      ...s,
      business: listingBizById.get(s.business_id) || null,
    })),
    supportSubscriptions: (supportSubs || []).map(s => ({
      ...s,
      business: supportBizById.get(s.biz_id) || null,
    })),
  })
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const supabase = getSupabase()

    // === PREMIUM SUBSCRIPTION ACTIONS ===

    if (body.action === 'activate') {
      const { subscription_id, amount } = body
      if (!subscription_id) return NextResponse.json({ error: 'subscription_id is required' }, { status: 400 })

      const { data: existing } = await supabase
        .from('subscriptions')
        .select('business_id')
        .eq('id', subscription_id)
        .maybeSingle()

      const now = new Date()
      const expiresAt = addDays(now, 30)

      const { error } = await supabase
        .from('subscriptions')
        .update({
          status: 'active',
          amount: Number(amount || 0),
          started_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
        })
        .eq('id', subscription_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      if (existing) {
        const { data: business } = await supabase
          .from('businesses')
          .select('name, phone')
          .eq('id', existing.business_id)
          .maybeSingle()
        if (business?.phone) {
          sendWhatsAppMessage(
            business.phone,
            [
              '🎉 *Your premium subscription is active!*',
              '',
              `Enjoy full statistics, conversations, bidding and competitor insights until ${expiresAt.toISOString().slice(0, 10)}.`,
              '',
              'Open your portal to explore: ' + (SITE_URL) + '/portal',
            ].join('\n')
          ).catch(() => {})
        }
      }
      // Revalidate portal pages for this business
      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      revalidatePath('/portal/conversations')
      revalidatePath('/portal/analytics')
      revalidatePath('/portal/improve')
      return NextResponse.json({ success: true })
    }

    if (body.action === 'extend') {
      const { subscription_id, days } = body
      if (!subscription_id || !days) return NextResponse.json({ error: 'subscription_id and days are required' }, { status: 400 })

      const { data: existing } = await supabase
        .from('subscriptions')
        .select('expires_at')
        .eq('id', subscription_id)
        .maybeSingle()

      const base = existing?.expires_at && new Date(existing.expires_at) > new Date()
        ? new Date(existing.expires_at)
        : new Date()
      const expiresAt = addDays(base, Number(days))

      const { error } = await supabase
        .from('subscriptions')
        .update({ status: 'active', expires_at: expiresAt.toISOString() })
        .eq('id', subscription_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      return NextResponse.json({ success: true })
    }

    if (body.action === 'cancel') {
      const { subscription_id, note } = body
      if (!subscription_id) return NextResponse.json({ error: 'subscription_id is required' }, { status: 400 })
      const { error } = await supabase
        .from('subscriptions')
        .update({ status: 'cancelled', admin_note: note || '' })
        .eq('id', subscription_id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true })
    }

    // === LISTING PAYMENT ACTIONS ===

    if (body.action === 'confirm_listing_payment') {
      const { subscription_id } = body
      if (!subscription_id) return NextResponse.json({ error: 'subscription_id is required' }, { status: 400 })

      // Manual admin override — same activation logic as the automatic
      // Paynow webhook (shared helper), but flagged as manual.
      const result = await activateListingSubscription(supabase, subscription_id, { autoConfirmed: false })
      if (!result.ok) {
        const status = result.error === 'Listing subscription not found' ? 404 : 500
        return NextResponse.json({ error: result.error }, { status })
      }

      return NextResponse.json({ success: true })
    }

    if (body.action === 'extend_listing') {
      const { subscription_id, days } = body
      if (!subscription_id || !days) return NextResponse.json({ error: 'subscription_id and days are required' }, { status: 400 })

      const { data: existing } = await supabase
        .from('listing_subscriptions')
        .select('business_id, expires_at')
        .eq('id', subscription_id)
        .maybeSingle()

      if (!existing) return NextResponse.json({ error: 'Listing subscription not found' }, { status: 404 })

      // Stacking: if expires_at is in the future, add days on top; otherwise start from now
      const base = existing.expires_at && new Date(existing.expires_at) > new Date()
        ? new Date(existing.expires_at)
        : new Date()
      const expiresAt = addDays(base, Number(days))

      const { error } = await supabase
        .from('listing_subscriptions')
        .update({ status: 'active', expires_at: expiresAt.toISOString() })
        .eq('id', subscription_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Ensure business is active
      await supabase
        .from('businesses')
        .update({ payment_status: 'active', verified: true })
        .eq('id', existing.business_id)

      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      revalidatePath('/pay')
      return NextResponse.json({ success: true })
    }

    if (body.action === 'extend_all_listings') {
      const { days } = body
      if (!days) return NextResponse.json({ error: 'days is required' }, { status: 400 })

      const { data: subs } = await supabase
        .from('listing_subscriptions')
        .select('id, business_id, expires_at')
        .limit(1000)

      const now = new Date()
      let updated = 0
      for (const sub of subs || []) {
        const base = sub.expires_at && new Date(sub.expires_at) > now ? new Date(sub.expires_at) : now
        const expiresAt = addDays(base, Number(days))
        const { error } = await supabase
          .from('listing_subscriptions')
          .update({ status: 'active', expires_at: expiresAt.toISOString() })
          .eq('id', sub.id)
        if (!error) {
          updated++
          await supabase
            .from('businesses')
            .update({ payment_status: 'active', verified: true })
            .eq('id', sub.business_id)
        }
      }

      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      revalidatePath('/pay')
      return NextResponse.json({ success: true, updated })
    }

    if (body.action === 'cancel_listing') {
      const { subscription_id } = body
      if (!subscription_id) return NextResponse.json({ error: 'subscription_id is required' }, { status: 400 })

      const { data: existing } = await supabase
        .from('listing_subscriptions')
        .select('business_id')
        .eq('id', subscription_id)
        .maybeSingle()

      const { error } = await supabase
        .from('listing_subscriptions')
        .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
        .eq('id', subscription_id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      if (existing) {
        await supabase
          .from('businesses')
          .update({ payment_status: 'expired' })
          .eq('id', existing.business_id)
      }

      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      revalidatePath('/pay')
      return NextResponse.json({ success: true })
    }

    if (body.action === 'activate_trial') {
      const { business_id } = body
      if (!business_id) return NextResponse.json({ error: 'business_id is required' }, { status: 400 })

      // Same eligibility, publication and 90-day rules as every other channel.
      const result = await startTrialForBusiness(business_id, { adminOverride: true })
      if (!result.ok || !result.trialExpiresAt || !result.business) {
        return NextResponse.json({ error: result.error || 'Could not activate trial' }, { status: 400 })
      }

      const business = result.business
      const now = new Date()

      if (business.phone) {
        await sendWhatsAppMessage(
          business.phone,
          [
            '🎉 *90-Day FREE Trial Activated!*',
            '',
            `Your business *${business.name}* is now live on WA Directory!`,
            '',
            `⏰ Trial period: ${now.toISOString().slice(0, 10)} to ${result.trialExpiresAt.slice(0, 10)}`,
            '',
            'No payment required. At the end of 90 days, you\'ll receive a reminder to renew.',
            '',
            `Profile: ${SITE_URL}/business/${business.slug || business.name}`,
            '',
            'Reply *help* anytime.',
          ].join('\n')
        ).catch(() => {})
      }

      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      return NextResponse.json({ success: true, expires_at: result.trialExpiresAt })
    }

    // === IT CONCIERGE SUPPORT SUBSCRIPTION ACTIONS ===

    if (body.action === 'activate_support') {
      const { subscription_id, amount } = body
      if (!subscription_id) return NextResponse.json({ error: 'subscription_id is required' }, { status: 400 })

      const { data: existing } = await supabase
        .from('support_subscriptions')
        .select('biz_id, tier')
        .eq('id', subscription_id)
        .maybeSingle()

      const now = new Date()
      const expiresAt = addDays(now, 30)

      const { error } = await supabase
        .from('support_subscriptions')
        .update({
          status: 'active',
          price_usd: Number(amount || 0),
          current_period_start: now.toISOString(),
          current_period_end: expiresAt.toISOString(),
        })
        .eq('id', subscription_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      if (existing) {
        const { data: business } = await supabase
          .from('businesses')
          .select('name, phone')
          .eq('id', existing.biz_id)
          .maybeSingle()
        if (business?.phone) {
          sendWhatsAppMessage(
            business.phone,
            [
              '🎉 *Your IT Concierge support is active!*',
              '',
              `Your ${existing.tier} package is active until ${expiresAt.toISOString().slice(0, 10)}.`,
              '',
              'Your dedicated concierge will be in touch via WhatsApp shortly.',
            ].join('\n')
          ).catch(() => {})
        }
      }
      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      return NextResponse.json({ success: true })
    }

    if (body.action === 'extend_support') {
      const { subscription_id, days } = body
      if (!subscription_id || !days) return NextResponse.json({ error: 'subscription_id and days are required' }, { status: 400 })

      const { data: existing } = await supabase
        .from('support_subscriptions')
        .select('current_period_end')
        .eq('id', subscription_id)
        .maybeSingle()

      if (!existing) return NextResponse.json({ error: 'Support subscription not found' }, { status: 404 })

      const base = existing.current_period_end && new Date(existing.current_period_end) > new Date()
        ? new Date(existing.current_period_end)
        : new Date()
      const expiresAt = addDays(base, Number(days))

      const { error } = await supabase
        .from('support_subscriptions')
        .update({ status: 'active', current_period_end: expiresAt.toISOString() })
        .eq('id', subscription_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      return NextResponse.json({ success: true })
    }

    if (body.action === 'cancel_support') {
      const { subscription_id } = body
      if (!subscription_id) return NextResponse.json({ error: 'subscription_id is required' }, { status: 400 })

      const { error } = await supabase
        .from('support_subscriptions')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', subscription_id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      revalidatePath('/portal')
      revalidatePath('/portal/billing')
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
