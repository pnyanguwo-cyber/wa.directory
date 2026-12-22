import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getSupabase } from '@/lib/supabase-server'
import { adminGuard } from '@/lib/admin-auth'
import { actingAdminPhone } from '@/lib/admin-actor'
import { currentAttribution } from '@/lib/attribution'
import { generateBusinessId } from '@/lib/business-id'
import { normalizeUsername, suggestUsername } from '@/lib/username'
import { digitsOnly, normalizeVoicePhone } from '@/lib/phone'
import { slugify } from '@/lib/utils'
import { duplicateMessage, findListingsByPhone } from '@/lib/duplicate-listing'
import { businessLinks } from '@/lib/business-links'
import { logAdminAction } from '@/lib/verification-log'
import { inviteAdminAddedOwner } from '@/lib/admin-owner-invite'
import {
  sanitizeQueuedProducts,
  sanitizeUploadFields,
  type UploadFields,
} from '@/lib/admin-upload-fields'
import { createOrgBranchesInCities, uniqueOrgSlug } from '@/lib/org-branches'

// Admin mass upload, part 2: review one entry.
//
// The reviewer can correct any parsed field, attach photos, then approve —
// which writes the listing and messages the owner — or skip the entry. The
// queue row keeps the business id, so the trail from paste to live listing is
// never lost.

const MISSING_TABLE =
  'The mass-upload queue table is missing. Run supabase/migrations/049_admin_upload_queue.sql against this database, then reload.'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function lost(message: string): boolean {
  return /schema cache|does not exist/i.test(message)
}

function rowFields(row: Record<string, unknown>): UploadFields {
  return sanitizeUploadFields({
    name: row.name,
    phone: row.phone,
    owner_phone: row.owner_phone,
    voice_phone: row.voice_phone,
    whatsapp_username: row.whatsapp_username,
    categories: row.categories,
    city: row.city,
    area: row.area,
    bio: row.bio,
    price_range: row.price_range,
    address: row.address,
    email: row.email,
    website: row.website,
    logo_url: row.logo_url,
    images: row.images,
  })
}

async function uniqueSlug(supabase: ReturnType<typeof getSupabase>, name: string): Promise<string> {
  const base = slugify(name) || 'business'
  let candidate = base
  for (let i = 2; i <= 20; i++) {
    const { data } = await supabase.from('businesses').select('id').eq('slug', candidate).maybeSingle()
    if (!data) return candidate
    candidate = `${base}-${i}`
  }
  return `${base}-${Date.now().toString(36)}`
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = adminGuard()
  if (denied) return denied

  const { id } = await params
  if (!UUID.test(id || '')) {
    return NextResponse.json({ error: 'Unknown queue entry' }, { status: 400 })
  }

  const body = (await request.json().catch(() => null)) as
    | (Record<string, unknown> & { action?: string; notifyOwner?: boolean })
    | null
  const action = String(body?.action || 'save')
  if (!['save', 'approve', 'skip', 'restore'].includes(action)) {
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  }

  const supabase = getSupabase()
  const { data: row, error: readError } = await supabase
    .from('admin_upload_queue')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (readError) {
    return NextResponse.json(
      { error: lost(readError.message) ? MISSING_TABLE : readError.message },
      { status: 500 }
    )
  }
  if (!row) return NextResponse.json({ error: 'That queue entry no longer exists.' }, { status: 404 })

  const reviewedBy = actingAdminPhone()

  if (action === 'skip') {
    const { error } = await supabase
      .from('admin_upload_queue')
      .update({ status: 'skipped', reviewed_by: reviewedBy, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, status: 'skipped' })
  }

  if (action === 'restore') {
    const { error } = await supabase
      .from('admin_upload_queue')
      .update({ status: 'pending', reviewed_by: '', reviewed_at: null, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, status: 'pending' })
  }

  const fields = sanitizeUploadFields(body, rowFields(row as Record<string, unknown>))

  if (action === 'save') {
    const { error } = await supabase
      .from('admin_upload_queue')
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, item: { ...row, ...fields } })
  }

  // ---- approve ----
  if (row.status === 'approved') {
    return NextResponse.json({ error: 'This entry was already approved.' }, { status: 409 })
  }
  if (!fields.name.trim()) {
    return NextResponse.json({ error: 'Add a business name before approving.' }, { status: 400 })
  }
  if (digitsOnly(fields.phone).length < 9) {
    return NextResponse.json({ error: 'Add a usable phone number before approving.' }, { status: 400 })
  }
  if (!fields.categories.length) {
    return NextResponse.json({ error: 'Pick at least one category before approving.' }, { status: 400 })
  }

  // The owner's number, when given, becomes the listing's number — exactly as
  // the Add Business form does — so cart and order replies reach the business.
  const ownerDigits = digitsOnly(fields.owner_phone)
  const listingPhone = ownerDigits ? `+${ownerDigits}` : fields.phone
  // A pasted landline/hotline is not a WhatsApp number. Without this the row
  // kept the column default ('whatsapp'), so the profile, QR and order links
  // offered a wa.me chat to a number that cannot receive it.
  const listingDigits = digitsOnly(listingPhone)
  const listingNational = (listingDigits.startsWith('263') ? listingDigits.slice(3) : listingDigits).replace(/^0+/, '')
  const listingIsMobile = /^7\d{8}$/.test(listingNational)

  const makeOrg = body?.makeOrg === true
  const orgName = String(body?.orgName || '').trim() || fields.name.trim()
  const branchCities = Array.isArray(body?.branchCities)
    ? [...new Set(
        (body.branchCities as unknown[])
          .filter((c): c is string => typeof c === 'string')
          .map(c => c.trim())
          .filter(Boolean)
      )].slice(0, 40)
    : []

  const duplicates = await findListingsByPhone(listingPhone)
  if (duplicates.length > 0) {
    const hint = makeOrg
      ? ` This number is already on the directory as “${duplicates[0].name}”. Open the Organizations tab, create the organization from that HQ listing, and pick the branch cities there.`
      : ''
    return NextResponse.json({ error: duplicateMessage(duplicates) + hint, duplicates }, { status: 409 })
  }

  const slug = await uniqueSlug(supabase, fields.name)
  const attribution = await currentAttribution('admin')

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

  let username = normalizeUsername(fields.whatsapp_username || '') || suggestUsername(fields.name)
  for (let i = 0; i < 10; i++) {
    const { data: taken } = await supabase
      .from('businesses')
      .select('id')
      .eq('username', username)
      .maybeSingle()
    if (!taken) break
    username = username.replace(/_\d+$/, '') + '_' + (i + 2)
  }

  // Photos the reviewer named become shop products; the remaining extras go to
  // the generated website's gallery, so a mass upload with several images
  // gives the listing a site and a shop immediately.
  const products = sanitizeQueuedProducts(body?.products, fields.images)
  const productImages = new Set(products.map(product => product.image_url))
  const gallery = fields.images
    .filter(url => url !== fields.logo_url && !productImages.has(url))
    .slice(0, 6)

  const { data: created, error: insertError } = await supabase
    .from('businesses')
    .insert({
      name: fields.name,
      slug,
      business_id: businessId,
      username,
      whatsapp_username: fields.whatsapp_username || null,
      category: fields.categories,
      phone: listingPhone,
      phone_type: listingIsMobile ? 'whatsapp' : 'voice',
      // Voice lines stay in national format (0242123456), like every other
      // voice_phone in the table: "+0242…" is not dialable and broke the tel:
      // link on cards, profiles and generated sites.
      voice_phone: normalizeVoicePhone(fields.voice_phone) || null,
      // The owner completes portal setup from this token.
      ...(ownerDigits ? { edit_token: crypto.randomUUID() } : {}),
      city: fields.city || null,
      area: fields.area || null,
      bio: fields.bio || null,
      price_range: fields.price_range || null,
      website: fields.website || null,
      website_short_url: fields.website_short_url || null,
      address: fields.address || '',
      email: fields.email || '',
      logo_url: fields.logo_url || null,
      verified: true,
      location: fields.city || '',
      show_location: true,
      featured_eligible: true,
      ...(gallery.length ? { site_content: { gallery } } : {}),
    })
    .select('id, edit_token, slug, business_id, username, name, phone, website_short_url')
    .single()

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  // Organisation mode: the approved listing becomes the HQ and each picked
  // city gets a branch listing with the same number and details. Each branch
  // is a normal listing, so its contacts and details can be edited later.
  let orgCreated = false
  let branchesCreated = 0
  let orgError = ''
  if (makeOrg) {
    const orgSlug = await uniqueOrgSlug(supabase, orgName)
    const { data: org, error: orgErr } = await supabase
      .from('organizations')
      .insert({ name: orgName, slug: orgSlug })
      .select('id, name')
      .single()
    if (orgErr || !org) {
      orgError = orgErr?.message || 'Could not create organization'
    } else {
      const { error: hqErr } = await supabase
        .from('businesses')
        .update({ org_id: org.id, is_hq: true })
        .eq('id', created.id)
      if (hqErr) {
        orgError = hqErr.message
      } else {
        orgCreated = true
        const result = await createOrgBranchesInCities({
          orgId: org.id,
          orgName,
          sourceBusinessId: created.id,
          cities: branchCities,
          verified: true,
        })
        branchesCreated = result.created.length
        if (result.error) orgError = result.error
      }
    }
  }

  // Attribution is written separately and best-effort: the listing itself must
  // never fail because migration 048 has not been applied somewhere yet.
  if (attribution.phone) {
    await supabase
      .from('businesses')
      .update({
        added_by_phone: attribution.phone,
        added_by_name: attribution.name,
        added_via: 'import',
      })
      .eq('id', created.id)
      .then(() => undefined, () => undefined)
  }

  let productsCreated = 0
  if (products.length) {
    const productRows = products.map((product, index) => ({
      business_id: created.id,
      name: product.name,
      slug: `${slugify(product.name) || 'item'}${index > 0 ? `-${index + 1}` : ''}`,
      price: product.price,
      image_url: product.image_url,
      status: 'active',
      currency_code: 'USD',
      price_type: 'fixed',
      availability_status: 'in_stock',
    }))
    const { error: productError } = await supabase.from('business_items').insert(productRows)
    if (productError) {
      // The listing is already live; a failed shop row must not undo it.
      console.error('[admin-uploads] could not create products:', productError.message)
    } else {
      productsCreated = productRows.length
    }
  }

  // Only the review's approval messages the owner: the queue exists so nobody
  // is contacted about an entry that has not been checked yet.
  let ownerNotified = false
  let notifyDetail = 'Approval completed without messaging the owner.'
  if (body?.notifyOwner !== false) {
    if (!ownerDigits) {
      notifyDetail = 'No owner number on this entry — nobody was messaged.'
    } else {
      try {
        const invite = await inviteAdminAddedOwner({
          name: fields.name,
          businessId: created.business_id || created.id,
          username: created.username || username,
          slug: created.slug || null,
          website_short_url: (created as { website_short_url?: string | null }).website_short_url || null,
          ownerPhone: `+${ownerDigits}`,
          editToken: created.edit_token ?? null,
          actorPhone: attribution.phone,
          actorName: attribution.name,
        })
        ownerNotified = invite.ownerInvited
        notifyDetail =
          invite.forwardedTo > 0
            ? `Owner message sent to ${invite.forwardedTo} admin number${invite.forwardedTo === 1 ? '' : 's'} for forwarding.`
            : ownerNotified
              ? 'Owner message sent directly.'
              : 'Owner message could not be sent — the owner must be told by hand.'
      } catch (e) {
        console.error('[admin-uploads] owner invite failed:', e)
        notifyDetail = 'Owner message could not be sent — the owner must be told by hand.'
      }
    }
  }

  const { error: updateError } = await supabase
    .from('admin_upload_queue')
    .update({
      ...fields,
      status: 'approved',
      business_id: created.id,
      reviewed_by: reviewedBy,
      reviewed_at: new Date().toISOString(),
      owner_notified: ownerNotified,
      notify_detail: notifyDetail,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (updateError) {
    // The listing exists; leave the row pending rather than pretending the
    // review is complete, so the admin sees it and does not approve it twice.
    console.error('[admin-uploads] could not close the queue row:', updateError.message)
  }

  await logAdminAction({
    action: 'add',
    actor: 'dashboard',
    actorPhone: reviewedBy,
    businessId: created.id,
    businessName: fields.name,
    detail: `Approved from the mass-upload queue. ${notifyDetail}${
      orgCreated ? ` Organization created with ${branchesCreated} branch${branchesCreated === 1 ? '' : 'es'}.` : ''
    }${orgError ? ` Organization error: ${orgError}` : ''}`,
  })

  try {
    revalidatePath('/')
  } catch {
    // Outside a request scope there is nothing to purge.
  }

  return NextResponse.json({
    ok: true,
    status: 'approved',
    business: {
      id: created.id,
      name: created.name,
      slug: created.slug,
      business_id: created.business_id,
      username: created.username,
    },
    links: businessLinks(created as { slug?: string | null; username?: string | null }),
    products_created: productsCreated,
    owner_notified: ownerNotified,
    notify_detail: notifyDetail,
    org_created: orgCreated,
    branches_created: branchesCreated,
    org_error: orgError,
  })
}
