import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { adminGuard } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'
import { logAdminAction } from '@/lib/verification-log'
import { SITE_URL } from '@/lib/site-url'

// Edit the listing behind an admin chat without leaving the conversation.
// Matching is by the number the person is chatting from, so only owners whose
// WhatsApp number is on the listing resolve automatically.

const COLUMNS =
  'id, name, username, slug, phone, voice_phone, city, area, address, bio, website, verified, payment_status, generate_site'

type BusinessRow = {
  id: string
  name: string
  username: string | null
  slug: string | null
  phone: string | null
  voice_phone: string | null
  city: string | null
  area: string | null
  address: string | null
  bio: string | null
  website: string | null
  verified: boolean | null
  payment_status: string | null
  generate_site: boolean | null
}

const digits = (value: unknown) => String(value || '').replace(/\D/g, '')

function present(row: BusinessRow) {
  const slug = row.slug || row.id
  return {
    id: row.id,
    name: row.name,
    username: row.username || '',
    slug: row.slug || '',
    phone: row.phone || '',
    voicePhone: row.voice_phone || '',
    city: row.city || '',
    area: row.area || '',
    address: row.address || '',
    bio: row.bio || '',
    website: row.website || '',
    verified: !!row.verified,
    paymentStatus: row.payment_status || '',
    links: {
      profile: `${SITE_URL}/business/${slug}`,
      site: `${SITE_URL}/site/${slug}`,
      portfolio: `${SITE_URL}/business/${slug}#shop`,
    },
  }
}

async function findForPhone(phone: string): Promise<BusinessRow | null> {
  const number = digits(phone)
  if (!number) return null
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('businesses')
    .select(COLUMNS)
    .or(`phone.eq.${number},voice_phone.eq.${number},added_by_phone.eq.${number}`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error || !data) return null
  return data as unknown as BusinessRow
}

export async function GET(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const params = new URL(request.url).searchParams

    // A listing picked from the search fallback (registrant number differs from
    // the number on the listing, so no automatic link exists).
    const id = params.get('businessId') || ''
    if (id) {
      const { data } = await getSupabase().from('businesses').select(COLUMNS).eq('id', id).maybeSingle()
      return NextResponse.json({ business: data ? present(data as unknown as BusinessRow) : null })
    }

    // Manual lookup by name / username / phone for unlinked chats.
    const q = (params.get('q') || '').replace(/[,()]/g, ' ').trim()
    if (q) {
      const term = q.slice(0, 60)
      const phonePart = digits(term)
      const ors = [`name.ilike.%${term}%`, `username.ilike.%${term}%`]
      if (phonePart.length >= 3) ors.push(`phone.ilike.%${phonePart}%`)
      const { data } = await getSupabase()
        .from('businesses')
        .select('id, name, username, slug, phone, city, verified')
        .or(ors.join(','))
        .order('created_at', { ascending: false })
        .limit(8)
      return NextResponse.json({
        results: (data || []).map(row => ({
          id: row.id,
          name: row.name,
          username: row.username || '',
          phone: row.phone || '',
          city: row.city || '',
          verified: !!row.verified,
        })),
      })
    }

    const phone = params.get('phone') || ''
    const business = await findForPhone(phone)
    if (!business) return NextResponse.json({ business: null })
    return NextResponse.json({ business: present(business) })
  } catch {
    return NextResponse.json({ error: 'Could not load the linked listing' }, { status: 500 })
  }
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

export async function PATCH(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = (await request.json()) as Record<string, unknown>
    const chatPhone = digits(body.phone)
    let business = await findForPhone(chatPhone)

    // A listing that was registered from a different number can still be
    // edited when the panel was opened for the resolved id.
    const givenId = String(body.businessId || '')
    if (!business && givenId) {
      const { data } = await getSupabase().from('businesses').select(COLUMNS).eq('id', givenId).maybeSingle()
      business = (data as unknown as BusinessRow) || null
    }
    if (!business) return NextResponse.json({ error: 'No listing is linked to this number' }, { status: 404 })

    const name = cleanText(body.name, 80)
    if (name.length < 2) {
      return NextResponse.json({ error: 'Business name must be at least 2 characters.' }, { status: 400 })
    }
    const phone = digits(body.phoneNumber ?? body.businessPhone)
    if (phone && (phone.length < 9 || phone.length > 15)) {
      return NextResponse.json({ error: 'Use a full phone number, e.g. 2637…' }, { status: 400 })
    }
    const website = cleanText(body.website, 300)
    if (website && !/^https?:\/\/\S+$/i.test(website)) {
      return NextResponse.json({ error: 'Website must start with http:// or https://' }, { status: 400 })
    }

    const patch: Record<string, unknown> = {
      name,
      city: cleanText(body.city, 120) || null,
      area: cleanText(body.area, 120) || null,
      address: cleanText(body.address, 160) || null,
      bio: cleanText(body.bio, 1200) || null,
      website: website || null,
    }
    if (phone) {
      patch.phone = phone
      patch.whatsapp_link = `https://wa.me/${phone}?text=${encodeURIComponent('Hi, I found you on WA Directory')}`
    }

    const { data, error } = await getSupabase()
      .from('businesses')
      .update(patch)
      .eq('id', business.id)
      .select(COLUMNS)
      .maybeSingle()
    if (error || !data) {
      return NextResponse.json({ error: 'Could not save those changes.' }, { status: 500 })
    }

    const updated = data as unknown as BusinessRow
    const slug = updated.slug || updated.id
    revalidatePath(`/business/${slug}`)
    revalidatePath(`/site/${slug}`)
    revalidatePath('/admin')

    logAdminAction({
      action: 'profile_edit_from_chat',
      businessId: updated.id,
      businessName: updated.name,
      detail: `Edited the listing from the chat with +${digits(business.phone)}.`,
    }).catch(() => {})

    return NextResponse.json({ business: present(updated) })
  } catch {
    return NextResponse.json({ error: 'Could not save those changes.' }, { status: 500 })
  }
}
