import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { adminGuard } from '@/lib/admin-auth'
import { businessLinks } from '@/lib/business-links'
import { logAdminAction } from '@/lib/verification-log'

// Verification trail for the admin portal: every approval, trial/paid
// activation, unverify and rejection, with the number we messaged, whether Meta
// accepted it, whether the receipt says it arrived, and the two links the owner
// should have received so a failed message can be relayed.
//
// The same screen carries the admin action log (listing edits and other
// non-decision work) because the question "who did this?" is the same one.

const MISSING_TRAIL =
  'The verification trail table is missing. Run supabase/migrations/044_verification_log.sql against this database, then reload — every approve/unverify will be recorded from then on.'

function lost(message: string): boolean {
  return /schema cache|does not exist/i.test(message)
}

/**
 * Mark an undelivered message as relayed by hand. Without this the "not
 * delivered" badge would stay lit forever after the owner had already been
 * reached the slow way.
 */
export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied
  const body = await request.json().catch(() => null)
  const id = Number((body as { id?: unknown } | null)?.id)
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  const supabase = getSupabase()
  const { data: row } = await supabase
    .from('verification_log')
    .select('business_id, business_name, notify_to')
    .eq('id', id)
    .maybeSingle()
  if (!row) return NextResponse.json({ error: 'That row no longer exists.' }, { status: 404 })

  const { error } = await supabase
    .from('verification_log')
    .update({ delivery_status: 'relayed', delivery_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAdminAction({
    action: 'resend',
    businessId: row.business_id,
    businessName: String(row.business_name || ''),
    detail: `Relayed the undelivered verification message by hand${row.notify_to ? ` to +${row.notify_to}` : ''}.`,
  })
  return NextResponse.json({ ok: true })
}

export async function GET(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const params = new URL(request.url).searchParams
  const raw = params.get('q') || ''
  // PostgREST filter syntax: keep the search term to plain characters.
  const q = raw.replace(/[%,()*\\"]/g, ' ').trim()

  const supabase = getSupabase()
  let query = supabase
    .from('verification_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(300)

  if (q) {
    query = query.or(`business_name.ilike.%${q}%,phone.ilike.%${q}%,actor.ilike.%${q}%,actor_phone.ilike.%${q}%`)
  }

  const [{ data, error }, auditRes] = await Promise.all([
    query,
    supabase
      .from('admin_audit_log')
      .select('id, actor, actor_phone, channel, action, business_id, business_name, detail, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
  ])

  if (error) {
    return NextResponse.json({ error: lost(error.message) ? MISSING_TRAIL : error.message }, { status: 500 })
  }

  const entries = data || []
  const audit = auditRes.error ? [] : auditRes.data || []

  // Links are resolved live from the business row: a slug that changes later
  // must not leave a dead link in the trail.
  const ids = [
    ...new Set([
      ...entries.map(row => row.business_id),
      ...audit.map(row => row.business_id),
    ].filter(Boolean)),
  ] as string[]
  const linkById = new Map<string, { profile: string; website: string; key: string }>()
  if (ids.length) {
    // `short_url` is preferred for the profile link. A database that has not
    // run migration 050 yet falls back to the plain columns.
    let businesses: { id: string; slug?: string | null; username?: string | null; short_url?: string | null }[] = []
    const withShort = await supabase
      .from('businesses')
      .select('id, slug, username, short_url')
      .in('id', ids)
    if (withShort.error) {
      const plain = await supabase.from('businesses').select('id, slug, username').in('id', ids)
      businesses = (plain.data || []) as typeof businesses
    } else {
      businesses = (withShort.data || []) as typeof businesses
    }
    for (const biz of businesses) {
      linkById.set(String(biz.id), {
        ...businessLinks(biz),
        key: String(biz.slug || biz.username || biz.id),
      })
    }
  }

  return NextResponse.json({
    entries: entries.map(row => ({
      ...row,
      links: row.business_id ? linkById.get(String(row.business_id)) || null : null,
    })),
    actions: audit.map(row => ({
      ...row,
      links: row.business_id ? linkById.get(String(row.business_id)) || null : null,
    })),
    // The header counts come from the same rows the list shows, so a filter
    // never contradicts the numbers above it.
    counts: {
      total: entries.length,
      today: entries.filter(row => Date.now() - new Date(row.created_at).getTime() < 86400000).length,
      failed: entries.filter(row => row.delivery_status === 'failed').length,
      unrecorded: entries.filter(row => row.notify_channel === 'unknown').length,
      unattributed: entries.filter(row => !row.actor_phone).length,
      actions: audit.length,
    },
  })
}
