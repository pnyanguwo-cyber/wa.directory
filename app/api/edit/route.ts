import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { toFullPhone, normalizeVoicePhone } from '@/lib/phone'
import { slugify, dedupeCategories } from '@/lib/utils'
import { logActivity } from '@/lib/activity-log'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { edit_token, name, bio, category, phone, country_code, whatsapp_username, city, area, areas, price_range, catalog_link, logo_url, website, address, show_location, is_remote, phone_type, voice_phone, lat, lng, address_verified } = body

    if (!edit_token) {
      return NextResponse.json({ error: 'Edit token is required' }, { status: 400 })
    }

    if (!name || !phone) {
      return NextResponse.json({ error: 'Name and phone are required' }, { status: 400 })
    }

    const supabase = getSupabase()

    const { data: existing, error: findError } = await supabase
      .from('businesses')
      .select('id')
      .eq('edit_token', edit_token)
      .single()

    if (findError || !existing) {
      return NextResponse.json({ error: 'Invalid or expired edit token' }, { status: 401 })
    }

    const slug = slugify(name)

    // Voice listings (landlines & hotlines) keep national format + Call button.
    const isVoice = phone_type === 'voice'
    const fullPhone = isVoice
      ? normalizeVoicePhone(String(phone))
      : toFullPhone(
          typeof country_code === 'string' && country_code ? country_code : '+263',
          String(phone)
        )
    const whatsappLink = isVoice
      ? null
      : `https://wa.me/${fullPhone}?text=Hi%2C%20I%20found%20you%20on%20WA%20Directory`
    // Optional secondary landline/hotline alongside a WhatsApp mobile (both types).
    const cleanVoicePhone = !isVoice && typeof voice_phone === 'string' && voice_phone.trim()
      ? normalizeVoicePhone(voice_phone.trim())
      : null

    const isRemote = body.is_remote === true || city === 'remote' || city === '*'
    const cityPhysical = isRemote ? '' : (typeof city === 'string' ? city : '')
    let areaList = Array.isArray(areas) ? areas.filter(Boolean) : []
    if (isRemote && !cityPhysical) areaList = []
    const primaryArea = areaList[0] || (typeof area === 'string' ? area : '') || ''

    const { error: updateError } = await supabase
      .from('businesses')
      .update({
        name,
        slug,
        whatsapp_username: whatsapp_username || null,
        bio: bio || null,
        category: dedupeCategories(category),
        phone: fullPhone,
        phone_type: isVoice ? 'voice' : 'whatsapp',
        voice_phone: cleanVoicePhone,
        country_code: isVoice ? null : (country_code || null),
        city: cityPhysical || null,
        area: primaryArea || null,
        areas: areaList,
        location: isRemote && !cityPhysical
          ? 'Zimbabwe'
          : [areaList.join(', '), cityPhysical, 'Zimbabwe'].filter(Boolean).join(', ') || '',
        is_remote: isRemote,
        price_range: price_range || null,
        catalog_link: catalog_link || null,
        logo_url: logo_url || null,
        website: website || null,
        whatsapp_link: whatsappLink,
        address: address || '',
        lat: typeof lat === 'number' && Number.isFinite(lat) ? lat : null,
        lng: typeof lng === 'number' && Number.isFinite(lng) ? lng : null,
        address_verified: address_verified === true,
        show_location: show_location !== false,
      })
      .eq('edit_token', edit_token)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    await logActivity({
      kind: 'listing_change',
      channel: 'web',
      actor: String(name).trim(),
      businessId: String(existing.id),
      businessName: String(name).trim(),
      summary: 'edited their listing details',
    })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
