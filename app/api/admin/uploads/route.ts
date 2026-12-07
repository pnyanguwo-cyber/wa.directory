import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { adminGuard } from '@/lib/admin-auth'
import { categories as staticCategories } from '@/data/categories'
import { parseMassUpload, matchCategory } from '@/lib/admin-upload-parse'
import { buildCategoryOptions } from '@/lib/utils'
import { actingAdminPhone } from '@/lib/admin-actor'
import { logAdminAction } from '@/lib/verification-log'

// Admin mass upload, part 1: paste many businesses and park them in a queue.
//
// Nothing is written to `businesses` here. Each parsed entry becomes a pending
// queue row the admin reviews one by one (Approve / Skip); approval is the only
// place a listing and an owner message are created.

const MISSING_TABLE =
  'The mass-upload queue table is missing. Run supabase/migrations/049_admin_upload_queue.sql against this database, then reload.'

function lost(message: string): boolean {
  return /schema cache|does not exist/i.test(message)
}

async function categorySource(): Promise<{ value: string; label: string }[]> {
  const known = staticCategories.map(c => ({ name: c.name, keywords: c.keywords, icon: c.icon }))
  try {
    const { data } = await getSupabase().from('categories').select('name, icon').eq('active', true)
    for (const row of (data || []) as { name?: string; icon?: string }[]) {
      if (!row.name) continue
      if (known.some(c => c.name.toLowerCase() === row.name!.toLowerCase())) continue
      known.push({ name: row.name, keywords: [], icon: row.icon || '' })
    }
  } catch {
    // A missing categories table must not block the queue; the built-ins are
    // enough to match the common trades.
  }
  return buildCategoryOptions(
    known.map(c => ({ name: c.name, icon: c.icon })),
    []
  )
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  const supabase = getSupabase()
  const [itemsRes, pendingRes, approvedRes, skippedRes, options] = await Promise.all([
    supabase
      .from('admin_upload_queue')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(300),
    supabase
      .from('admin_upload_queue')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('admin_upload_queue')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved'),
    supabase
      .from('admin_upload_queue')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'skipped'),
    categorySource(),
  ])

  if (itemsRes.error) {
    return NextResponse.json(
      { error: lost(itemsRes.error.message) ? MISSING_TABLE : itemsRes.error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({
    items: itemsRes.data || [],
    categories: options,
    counts: {
      pending: pendingRes.count || 0,
      approved: approvedRes.count || 0,
      skipped: skippedRes.count || 0,
    },
  })
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const body = await request.json().catch(() => null)
  // Cap the paste before parsing: this is an admin screen, but a pasted file
  // should never be able to balloon the request.
  const text = String((body as { text?: unknown } | null)?.text || '').slice(0, 120_000)
  if (!text.trim()) {
    return NextResponse.json({ error: 'Paste at least one business first.' }, { status: 400 })
  }

  const parsed = parseMassUpload(text)
  if (!parsed.length) {
    return NextResponse.json(
      {
        error:
          'No businesses found in that text. Put one business per block, separated by a blank line or ---, and include at least a name.',
      },
      { status: 400 }
    )
  }

  const known: { name: string; keywords?: string[] }[] = staticCategories.map(c => ({
    name: c.name,
    keywords: c.keywords,
  }))
  try {
    const { data } = await getSupabase().from('categories').select('name').eq('active', true)
    for (const row of (data || []) as { name?: string }[]) {
      if (row.name && !known.some(c => c.name.toLowerCase() === row.name!.toLowerCase())) {
        known.push({ name: row.name })
      }
    }
  } catch {
    // Built-in categories still work.
  }

  const batchId = crypto.randomUUID()
  const rows = parsed.map(entry => ({
    batch_id: batchId,
    status: 'pending',
    name: entry.name,
    phone: entry.phone,
    owner_phone: entry.owner_phone,
    voice_phone: entry.voice_phone,
    whatsapp_username: entry.whatsapp_username,
    categories: entry.categories.map(raw => matchCategory(raw, known) || raw),
    city: entry.city,
    area: entry.area,
    bio: entry.bio,
    price_range: entry.price_range,
    address: entry.address,
    email: entry.email,
    website: entry.website,
    logo_url: entry.logo_url,
    images: entry.images,
    source_text: entry.source_text,
    parse_note: entry.parse_note,
    reviewed_by: '',
  }))

  const supabase = getSupabase()
  const { data, error } = await supabase.from('admin_upload_queue').insert(rows).select('id')
  if (error) {
    return NextResponse.json(
      { error: lost(error.message) ? MISSING_TABLE : error.message },
      { status: 500 }
    )
  }

  await logAdminAction({
    action: 'add',
    actor: 'dashboard',
    actorPhone: actingAdminPhone(),
    businessName: '',
    detail: `Queued ${rows.length} business${rows.length === 1 ? '' : 'es'} from a mass upload for one-by-one review.`,
  })

  return NextResponse.json({ ok: true, added: rows.length, batchId, ids: (data || []).map(r => r.id) })
}
