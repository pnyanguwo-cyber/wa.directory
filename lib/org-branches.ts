import { getSupabase } from './supabase-server'
import { generateBusinessId } from './business-id'
import { normalizeUsername, suggestUsername } from './username'
import { slugify } from './utils'

type Supa = ReturnType<typeof getSupabase>

export interface CreatedBranch {
  id: string
  name: string
  city: string
  branch_label: string
}

export interface BranchCreateResult {
  created: CreatedBranch[]
  skipped: string[]
  error?: string
}

async function uniqueSlug(supabase: Supa, name: string): Promise<string> {
  const base = slugify(name) || 'branch'
  let candidate = base
  for (let i = 2; i <= 30; i++) {
    const { data } = await supabase.from('businesses').select('id').eq('slug', candidate).maybeSingle()
    if (!data) return candidate
    candidate = `${base}-${i}`
  }
  return `${base}-${Date.now().toString(36)}`
}

async function uniqueOrgSlug(supabase: Supa, name: string): Promise<string> {
  const base = slugify(name) || 'org'
  let candidate = base
  for (let i = 2; i <= 30; i++) {
    const { data } = await supabase.from('organizations').select('id').eq('slug', candidate).maybeSingle()
    if (!data) return candidate
    candidate = `${base}-${i}`
  }
  return `${base}-${Date.now().toString(36)}`
}

async function uniqueBusinessId(supabase: Supa): Promise<string> {
  let id = generateBusinessId()
  for (let i = 0; i < 5; i++) {
    const { data } = await supabase.from('businesses').select('id').eq('business_id', id).maybeSingle()
    if (!data) return id
    id = generateBusinessId()
  }
  return id
}

async function uniqueUsername(supabase: Supa, name: string): Promise<string> {
  let username = normalizeUsername(name) || suggestUsername(name)
  for (let i = 0; i < 10; i++) {
    const { data } = await supabase.from('businesses').select('id').eq('username', username).maybeSingle()
    if (!data) return username
    username = username.replace(/_\d+$/, '') + '_' + (i + 2)
  }
  return `${username}_${Date.now().toString(36).slice(-4)}`
}

export { uniqueOrgSlug }

/**
 * Copy one HQ listing into a branch listing for each city picked by the admin.
 * The branch keeps the HQ's number, categories, description and logo, and gets
 * its own slug, business id, username and edit token so its contacts and
 * details can be changed later without touching the HQ. Cities already present
 * in the organization are skipped.
 */
export async function createOrgBranchesInCities(input: {
  orgId: string
  orgName: string
  sourceBusinessId: string
  cities: string[]
  verified?: boolean
}): Promise<BranchCreateResult> {
  const supabase = getSupabase()
  const orgName = input.orgName.trim()
  const wanted = [...new Set(
    (input.cities || [])
      .map(city => String(city || '').trim())
      .filter(Boolean)
  )].slice(0, 40)

  if (!orgName) return { created: [], skipped: [], error: 'Organization name is required' }
  if (!wanted.length) return { created: [], skipped: [] }

  const { data: source, error: sourceError } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', input.sourceBusinessId)
    .maybeSingle()
  if (sourceError) return { created: [], skipped: [], error: sourceError.message }
  if (!source) return { created: [], skipped: [], error: 'HQ listing not found' }

  const { data: existing } = await supabase
    .from('businesses')
    .select('city, branch_label')
    .eq('org_id', input.orgId)
  const takenCities = new Set(
    (existing || []).map((b: { city?: string | null }) => String(b.city || '').trim().toLowerCase()).filter(Boolean)
  )

  const created: CreatedBranch[] = []
  const skipped: string[] = []

  for (const city of wanted) {
    const cityKey = city.toLowerCase()
    if (takenCities.has(cityKey)) {
      skipped.push(city)
      continue
    }

    const name = `${orgName} ${city}`.trim().slice(0, 120)
    const slug = await uniqueSlug(supabase, name)
    const businessId = await uniqueBusinessId(supabase)
    const username = await uniqueUsername(supabase, name)
    const listingDigits = String(source.phone || '').replace(/\D/g, '')
    const national = (listingDigits.startsWith('263') ? listingDigits.slice(3) : listingDigits).replace(/^0+/, '')
    const isMobile = /^7\d{8}$/.test(national)

    const { data: branch, error } = await supabase
      .from('businesses')
      .insert({
        name,
        slug,
        business_id: businessId,
        username,
        whatsapp_username: null,
        whatsapp_link: isMobile && source.phone ? `https://wa.me/${listingDigits}?text=${encodeURIComponent('Hi, I found you on WA Directory')}` : null,
        category: source.category || [],
        phone: source.phone,
        phone_type: source.phone_type || (isMobile ? 'whatsapp' : 'voice'),
        voice_phone: source.voice_phone || null,
        country_code: source.country_code || '+263',
        city,
        area: '',
        areas: [],
        location: `${city}, Zimbabwe`,
        lat: null,
        lng: null,
        bio: source.bio || null,
        price_range: source.price_range || null,
        website: source.website || null,
        website_short_url: source.website_short_url || null,
        catalog_link: source.catalog_link || null,
        address: '',
        email: source.email || '',
        logo_url: source.logo_url || null,
        verified: input.verified !== false,
        payment_status: 'active',
        show_location: true,
        featured_eligible: source.featured_eligible !== false,
        org_id: input.orgId,
        is_hq: false,
        branch_label: city,
        edit_token: crypto.randomUUID(),
      })
      .select('id, name, city, branch_label')
      .single()

    if (error || !branch) {
      console.error('[org-branches] could not create branch:', city, error?.message)
      skipped.push(city)
      continue
    }

    takenCities.add(cityKey)
    created.push(branch as CreatedBranch)
  }

  return { created, skipped }
}
