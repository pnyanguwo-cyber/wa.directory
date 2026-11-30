import { NextResponse } from 'next/server'
import { getBotSetting } from '@/lib/bot-settings'
import { getSupabase } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

// Public companion to /api/admin/activity. Whether it answers at all is a
// dashboard switch (`activity_feed_public`), off by default, so visitors never
// see the feed unless an admin deliberately publishes it.
//
// Public rows are deliberately narrower than the admin ones: no actor names,
// no phone numbers, no detail objects, and only the kinds that are already
// public by nature (a visit, a click, a review). Searches, chat content and
// sign-ins stay admin-only even when the feed is public.
const PUBLIC_KINDS = [
  'site_view',
  'profile_view',
  'qr_scan',
  'chat_open',
  'click_whatsapp',
  'click_call',
  'click_website',
  'click_my_site',
  'click_catalog',
  'click_directions',
  'click_social',
  'share',
  'review',
]

async function feedIsPublic(): Promise<boolean> {
  return ((await getBotSetting('activity_feed_public')) || '').trim() === 'on'
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const enabled = await feedIsPublic()
  if (!enabled) {
    return NextResponse.json({ enabled: false }, { status: 404 })
  }
  // The floating widget probes once per browser session before mounting.
  if (searchParams.get('probe') === '1') {
    return NextResponse.json({ enabled: true })
  }

  const after = Math.max(0, Number.parseInt(searchParams.get('after') || '0', 10) || 0)
  const limit = Math.min(60, Math.max(1, Number.parseInt(searchParams.get('limit') || '30', 10) || 30))

  try {
    let query = getSupabase()
      .from('activity_events')
      .select('id, kind, channel, business_name, summary, created_at')
      .in('kind', PUBLIC_KINDS)
      .order('id', { ascending: false })
      .limit(limit)
    if (after > 0) query = query.gt('id', after)

    const { data, error } = await query
    if (error) {
      return NextResponse.json({ enabled, events: [], cursor: after }, { status: 200 })
    }

    const events = (data || []) as { id: number }[]
    return NextResponse.json({
      enabled,
      events,
      cursor: events.length ? Number(events[0].id) : after,
      now: new Date().toISOString(),
    })
  } catch {
    return NextResponse.json({ enabled, events: [], cursor: after }, { status: 200 })
  }
}
