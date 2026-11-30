import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { logActivity, type ActivityKind } from '@/lib/activity-log'

const VALID_TYPES = new Set([
  'profile_view', 'click_whatsapp', 'click_call', 'click_website',
  'impression', 'qr_scan', 'bot_search', 'bot_chat_open',
  'share_bot', 'share_web', 'site_view',
  'click_my_site', 'click_catalog', 'click_directions', 'click_social',
])

// Which stat events are worth a line in the admin's live activity feed.
// Impressions are deliberately left out: they arrive in batches of 100 and
// would bury everything else.
const ACTIVITY: Record<string, { kind: ActivityKind; summary: string }> = {
  site_view: { kind: 'site_view', summary: 'opened the website' },
  profile_view: { kind: 'profile_view', summary: 'viewed the listing' },
  click_whatsapp: { kind: 'click_whatsapp', summary: 'tapped the WhatsApp button' },
  click_call: { kind: 'click_call', summary: 'tapped Call' },
  click_website: { kind: 'click_website', summary: 'opened the external website' },
  click_my_site: { kind: 'click_my_site', summary: 'opened their WA Directory website' },
  click_catalog: { kind: 'click_catalog', summary: 'opened their WhatsApp catalogue' },
  click_directions: { kind: 'click_directions', summary: 'asked for directions' },
  click_social: { kind: 'click_social', summary: 'opened a social profile' },
  qr_scan: { kind: 'qr_scan', summary: 'scanned the QR code' },
  bot_chat_open: { kind: 'chat_open', summary: 'started a WhatsApp chat' },
  bot_search: { kind: 'search_whatsapp', summary: 'matched a WhatsApp search' },
  share_bot: { kind: 'share', summary: 'shared the listing on WhatsApp' },
  share_web: { kind: 'share', summary: 'shared the listing' },
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const events = body.events ? body.events : [{ ...body }]

    const rows: { business_id: string; type: string; category: string; city: string }[] = []
    for (const ev of events) {
      if (!ev.business_id || typeof ev.business_id !== 'string' || !VALID_TYPES.has(ev.type)) continue
      rows.push({
        business_id: ev.business_id,
        type: ev.type,
        category: typeof ev.category === 'string' ? ev.category : '',
        city: typeof ev.city === 'string' ? ev.city : '',
      })
    }

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 })
    }

    const supabase = getSupabase()
    await supabase.from('stats_events').insert(rows)

    // Names for the feed in one lookup rather than one per event.
    const notable = rows.filter(row => ACTIVITY[row.type])
    if (notable.length > 0) {
      const ids = [...new Set(notable.map(row => row.business_id))]
      const { data: businesses } = await supabase.from('businesses').select('id, name').in('id', ids)
      const names = new Map((businesses || []).map(b => [String(b.id), String(b.name || '')]))
      await Promise.all(
        notable.map(row => {
          const entry = ACTIVITY[row.type]
          return logActivity({
            kind: entry.kind,
            channel: 'web',
            actor: 'Visitor',
            businessId: row.business_id,
            businessName: names.get(row.business_id) || '',
            summary: entry.summary,
            detail:
              row.category || row.city
                ? { category: row.category, city: row.city }
                : undefined,
          })
        })
      )
    }

    return NextResponse.json({ success: true, count: rows.length })
  } catch {
    return NextResponse.json({ success: false }, { status: 500 })
  }
}