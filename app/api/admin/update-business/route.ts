import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/admin-auth'
import { adminGuard } from '@/lib/admin-auth'
import { dedupeCategories } from '@/lib/utils'
import { logAdminAction } from '@/lib/verification-log'
import { actingAdminPhone } from '@/lib/admin-actor'
import { logActivity } from '@/lib/activity-log'
import { normalizeVoicePhone } from '@/lib/phone'

// Readable field names for the audit line ("website: — → https://…").
const FIELD_LABELS: Record<string, string> = {
  name: 'name',
  phone: 'phone',
  voice_phone: 'number for calls',
  whatsapp_username: 'WhatsApp username',
  category: 'categories',
  areas: 'areas',
  city: 'city',
  bio: 'description',
  price_range: 'price range',
  catalog_link: 'catalog link',
  logo_url: 'logo',
  website: 'website',
  website_short_url: 'shortened website URL',
  verified: 'verified',
  payment_status: 'payment status',
  address: 'address',
  requested_category: 'requested category',
  email: 'email',
}

function flat(value: unknown): string {
  if (value == null) return ''
  if (Array.isArray(value)) return value.filter(Boolean).join(', ')
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  return String(value).trim()
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const { id, name, phone, voice_phone, country_code, whatsapp_username, category, areas, city, area, bio, price_range, catalog_link, logo_url, website, website_short_url, verified, payment_status, address, show_location, featured_eligible, requested_category, email } = body

    if (!id || !name || !phone) {
      return NextResponse.json({ error: 'Name and phone are required' }, { status: 400 })
    }

    const supabase = getSupabase()

    const fullPhone = String(phone).replace(/[^0-9]/g, '')
    const areaList = Array.isArray(areas) ? areas.filter(Boolean) : []
    const primaryArea = areaList[0] || (area || '')

    // The current row is read for two reasons: the pending-category rename
    // below, and the before/after line the audit log keeps for every edit.
    const { data: current } = await supabase
      .from('businesses')
      .select('name, phone, voice_phone, whatsapp_username, category, areas, city, bio, price_range, catalog_link, logo_url, website, website_short_url, verified, payment_status, address, requested_category, email')
      .eq('id', id)
      .maybeSingle()
    const before = (current || {}) as Record<string, unknown>

    // Keep the owner's pending category request in step with a spelling fix,
    // otherwise approving it later would restore the misspelled name and leave
    // the "Other" placeholder on the listing forever.
    let pendingRename: { from: string; to: string } | null = null
    if (typeof requested_category === 'string') {
      const nextRequested = requested_category.trim()
      const previous = String((before.requested_category as string | null | undefined) || '').trim()
      if (previous && previous.toLowerCase() !== nextRequested.toLowerCase() && nextRequested) {
        pendingRename = { from: previous, to: nextRequested }
      }
    }

    const { error } = await supabase
      .from('businesses')
      .update({
        name: name.trim(),
        phone: fullPhone,
        ...(typeof voice_phone === 'string' ? { voice_phone: normalizeVoicePhone(voice_phone) || null } : {}),
        country_code: country_code || '+263',
        whatsapp_username: whatsapp_username || null,
        // Only touch categories when the caller actually sent them — a partial
        // save must never blank the listing's categories.
        ...(category !== undefined ? { category: dedupeCategories(category) } : {}),
        areas: areaList,
        area: primaryArea,
        city: city || '',
        bio: bio || null,
        price_range: price_range || null,
        catalog_link: catalog_link || null,
        logo_url: logo_url || null,
        website: website || null,
        website_short_url: website_short_url || null,
        verified: !!verified,
        // Optional direct payment-status override; only accept known values.
        ...(typeof payment_status === 'string' && ['active', 'pending', 'expired', 'unpaid'].includes(payment_status)
          ? { payment_status }
          : {}),
        location: [primaryArea, city, 'Zimbabwe'].filter(Boolean).join(', ') || '',
        address: address || '',
        email: typeof email === 'string' ? email.trim() : (before.email || ''),
        show_location: show_location !== false,
        featured_eligible: featured_eligible !== false,
        ...(typeof requested_category === 'string' ? { requested_category: requested_category.trim() || null } : {}),
      })
      .eq('id', id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // One audit row per save: who changed what, on which listing. Toggling
    // `verified` from the editor is a decision in its own right, so it is
    // called out by name rather than buried in a field list.
    const changes: string[] = []
    const after: Record<string, unknown> = {
      name: String(name).trim(),
      phone: fullPhone,
      voice_phone: typeof voice_phone === 'string' ? normalizeVoicePhone(voice_phone) : (before.voice_phone || ''),
      whatsapp_username: whatsapp_username || '',
      category: dedupeCategories(category ?? before.category),
      areas: areaList,
      city: city || '',
      bio: bio || '',
      price_range: price_range || '',
      catalog_link: catalog_link || '',
      logo_url: logo_url || '',
      website: website || '',
      website_short_url: website_short_url || '',
      verified: !!verified,
      payment_status: typeof payment_status === 'string' ? payment_status : before.payment_status,
      address: address || '',
      email: typeof email === 'string' ? email.trim() : (before.email || ''),
      requested_category: typeof requested_category === 'string' ? requested_category.trim() : before.requested_category,
    }
    for (const [field, label] of Object.entries(FIELD_LABELS)) {
      const from = flat(before[field])
      const to = flat(after[field])
      if (from === to) continue
      if (field === 'verified') {
        changes.push(to === 'yes' ? 'verified: off → on (no owner message sent)' : 'verified: on → off (no owner message sent)')
      } else if (field === 'requested_category') {
        continue
      } else {
        changes.push(`${label}: ${from || '—'} → ${to || '—'}`)
      }
    }
    if (changes.length) {
      await logAdminAction({
        action: 'edit',
        businessId: String(id),
        businessName: String(name).trim(),
        detail: changes.join(' · ').slice(0, 1800),
        actorPhone: actingAdminPhone(),
      })
      const admin = actingAdminPhone()
      await logActivity({
        kind: 'listing_change',
        channel: 'admin',
        actor: admin ? `+${admin}` : 'Admin',
        businessId: String(id),
        businessName: String(name).trim(),
        summary: `listing edited: ${changes.slice(0, 3).join(', ')}`,
        detail: { changes: changes.join(' · ').slice(0, 1000) },
      })
    }

    if (pendingRename) {
      const { data: requests } = await supabase
        .from('feature_requests')
        .select('id, name')
        .eq('business_id', id)
        .eq('type', 'category')
        .eq('status', 'pending')
      for (const req of requests || []) {
        if (String((req as { name: string }).name).toLowerCase() !== pendingRename.from.toLowerCase()) continue
        await supabase
          .from('feature_requests')
          .update({ name: pendingRename.to })
          .eq('id', (req as { id: string }).id)
      }
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
