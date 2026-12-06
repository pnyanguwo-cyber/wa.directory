import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { adminGuard } from '@/lib/admin-auth'
import { actingAdminPhone } from '@/lib/admin-actor'
import { businessLinks } from '@/lib/business-links'
import { normalizeShortUrl, suggestShortNames } from '@/lib/short-links'
import { logAdminAction } from '@/lib/verification-log'

// Save (or clear) the short link the team created for a listing.
//
// The portal does not call a shortener itself: an admin copies the suggested
// name, makes the link on whichever service they use, and pastes the finished
// URL here. Every verification message then uses it.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const MISSING_COLUMN =
  'Short links need one more migration. Run supabase/migrations/050_business_short_links.sql against this database, then reload.'

function lostColumn(message: string): boolean {
  return /schema cache|does not exist|column .*short_url/i.test(message)
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const body = (await request.json().catch(() => null)) as
    | { business_id?: unknown; short_url?: unknown; short_name?: unknown }
    | null

  const businessId = String(body?.business_id || '')
  if (!UUID.test(businessId)) {
    return NextResponse.json({ error: 'Unknown listing' }, { status: 400 })
  }

  const rawUrl = String(body?.short_url || '').trim()
  const clearing = rawUrl.length === 0
  const shortUrl = clearing ? '' : normalizeShortUrl(rawUrl)
  if (!clearing && !shortUrl) {
    return NextResponse.json(
      { error: 'Paste the finished short link, for example https://bit.ly/3abcXYZ' },
      { status: 400 }
    )
  }

  const supabase = getSupabase()
  const { data: business, error: readError } = await supabase
    .from('businesses')
    .select('id, name, slug, username')
    .eq('id', businessId)
    .maybeSingle()

  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 })
  if (!business) return NextResponse.json({ error: 'That listing no longer exists.' }, { status: 404 })

  const shortName = clearing
    ? ''
    : String(body?.short_name || '').trim().slice(0, 60) ||
      suggestShortNames(business as { name?: string; slug?: string | null; username?: string | null })[0] ||
      ''

  const { error: updateError } = await supabase
    .from('businesses')
    .update({ short_url: shortUrl, short_name: shortName })
    .eq('id', businessId)

  if (updateError) {
    return NextResponse.json(
      { error: lostColumn(updateError.message) ? MISSING_COLUMN : updateError.message },
      { status: 500 }
    )
  }

  await logAdminAction({
    action: 'edit',
    actor: 'dashboard',
    actorPhone: actingAdminPhone(),
    businessId,
    businessName: business.name || '',
    detail: clearing
      ? 'Short link removed — messages fall back to the /u/ username shortcut.'
      : `Short link set: ${shortUrl}`,
  })

  return NextResponse.json({
    ok: true,
    short_url: shortUrl,
    short_name: shortName,
    links: businessLinks({ ...business, short_url: shortUrl }),
  })
}
