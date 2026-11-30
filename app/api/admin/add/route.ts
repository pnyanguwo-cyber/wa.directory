import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/admin-auth'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { digitsOnly } from '@/lib/phone'
import { slugify, dedupeCategories } from '@/lib/utils'
import { duplicateMessage, findListingsByPhone } from '@/lib/duplicate-listing'
import { currentAttribution } from '@/lib/attribution'
import { adminOperators } from '@/lib/admin-actor'
import { generateBusinessId } from '@/lib/business-id'
import { normalizeUsername, suggestUsername } from '@/lib/username'
import { adminAddedOwnerMessage } from '@/lib/registration-messages'
import {
  getRegistrationRouting,
  routeAdminAddedRegistration,
} from '@/lib/registration-routing'

export async function POST(request: Request) {
  try {
    if (!isAdmin()) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, category, phone, whatsapp_username, city, area, bio, price_range, whatsapp_link, catalog_link, logo_url, verified, address, show_location, featured_eligible, owner_phone, voice_phone, requested_category } = body

    if (!name || !category || !phone) {
      return NextResponse.json({ error: 'Name, category, and phone are required' }, { status: 400 })
    }

    // When an admin adds a business for someone else, that owner's number — not
    // the admin's — must be the listing's phone, so every cart and order reply
    // reaches the person who actually runs the business.
    const ownerDigits = digitsOnly(String(owner_phone || ''))
    const listingPhone = ownerDigits ? `+${ownerDigits}` : phone

    // One number, one listing. An agent adding a shop that is already on the
    // directory would fork its reviews, stats and orders, so the number is
    // checked before anything is written — only the owner may add another
    // listing (a branch) from their own portal.
    const duplicates = await findListingsByPhone(listingPhone)
    if (duplicates.length > 0) {
      return NextResponse.json(
        { error: duplicateMessage(duplicates), duplicates },
        { status: 409 }
      )
    }

    const slug = slugify(name)

    const supabase = getSupabase()
    const attribution = await currentAttribution('admin')

    // The forwarded owner message quotes the business ID and @username, and
    // the owner needs both to log in to the portal — so generate them here
    // rather than leaving the columns empty.
    let businessId = generateBusinessId()
    for (let i = 0; i < 5; i++) {
      const { data: taken } = await supabase
        .from('businesses')
        .select('id')
        .eq('business_id', businessId)
        .maybeSingle()
      if (!taken) break
      businessId = generateBusinessId()
    }

    let username = normalizeUsername(whatsapp_username || '') || suggestUsername(name)
    for (let i = 0; i < 10; i++) {
      const { data: taken } = await supabase
        .from('businesses')
        .select('id')
        .eq('username', username)
        .maybeSingle()
      if (!taken) break
      username = username.replace(/_\d+$/, '') + '_' + (i + 2)
    }

    const { data, error } = await supabase
      .from('businesses')
      .insert({
        name,
        slug,
        business_id: businessId,
        username,
        whatsapp_username: whatsapp_username || null,
        category: dedupeCategories(category),
        phone: listingPhone,
        voice_phone: digitsOnly(String(voice_phone || '')) ? `+${digitsOnly(String(voice_phone))}` : null,
        requested_category: requested_category || null,
        // Owners complete the portal setup themselves from this token.
        ...(ownerDigits ? { edit_token: crypto.randomUUID() } : {}),
        city: city || null,
        area: area || null,
        bio: bio || null,
        price_range: price_range || null,
        whatsapp_link: whatsapp_link || null,
        catalog_link: catalog_link || null,
        logo_url: logo_url || null,
        verified: verified ?? true,
        location: city || '',
        address: address || '',
        show_location: show_location !== false,
        featured_eligible: featured_eligible !== false,
      })
      .select('id, edit_token, slug, business_id, username')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Attribution is written separately and best-effort: the listing itself
    // must never fail because the attribution migration has not been applied
    // to an environment yet.
    if (attribution.phone) {
      await supabase
        .from('businesses')
        .update({
          added_by_phone: attribution.phone,
          added_by_name: attribution.name,
          added_via: attribution.via,
        })
        .eq('id', data.id)
        .then(() => undefined, () => undefined)
    }

    // Hand the listing to its owner. Admin/agent registrations do not message
    // the owner directly: the owner message goes back to the admin numbers,
    // who forward it from their own WhatsApp — and the agent only learns that
    // admin has it. Settings → Registration messages decides who receives what.
    let ownerInvited = false
    let forwardedTo = 0
    if (ownerDigits) {
      const ownerMessage = adminAddedOwnerMessage({
        name,
        businessId: data.business_id || data.id,
        username: data.username || username,
        ownerPhone: `+${ownerDigits}`,
        editToken: data.edit_token,
      })

      const routing = await getRegistrationRouting()
      if (routing.forwardOnAdminAdd) {
        const operators = await adminOperators()
        const operator = operators.find(o => o.phone === attribution.phone)
        const result = await routeAdminAddedRegistration({
          businessId: data.business_id || data.id,
          name,
          ownerPhone: `+${ownerDigits}`,
          ownerMessage,
          actorPhone: attribution.phone,
          actorName: attribution.name,
          via: operator?.superAdmin ? 'admin' : 'agent',
        })
        forwardedTo = result.forwardedTo
      } else {
        // Forwarding switched off: tell the owner ourselves so the listing is
        // never stranded without its setup links.
        ownerInvited = await sendWhatsAppMessage(`+${ownerDigits}`, ownerMessage).catch(() => false)
      }
    }

    return NextResponse.json({
      success: true,
      id: data.id,
      owner_invited: Boolean(ownerDigits && (ownerInvited || forwardedTo > 0)),
      forwarded_to: forwardedTo,
    })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
