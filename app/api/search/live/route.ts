import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { BUSINESS_CARD_COLUMNS } from '@/lib/business-select'
import { FALLBACK_BUSINESS_COVER } from '@/lib/business-cover'
import { parseSiteContent } from '@/lib/site-content'
import { getCategoryImage } from '@/data/category-images'
import { categories, matchCategory } from '@/data/categories'
import type { Business, BusinessItem } from '@/types'

export const dynamic = 'force-dynamic'

const BUSINESS_LIMIT = 12
const ITEM_LIMIT = 6

// Small in-memory cache so repeated keystrokes and backspacing do not hit the
// database again. Results are short-lived because listings rarely change.
const CACHE_TTL_MS = 60_000
const CACHE_MAX = 100
const searchCache = new Map<string, { businesses: unknown[]; items: unknown[]; expires: number }>()

// Filler words that do not narrow what the visitor is looking for.
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'in', 'at', 'near', 'around', 'me',
  'service', 'services', 'company', 'companies', 'shop', 'shops', 'business',
  'businesses', 'provider', 'providers', 'best', 'top', 'cheap', 'affordable',
])

function meaningfulTokens(qLower: string): string[] {
  return qLower
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2 && !STOP_WORDS.has(t))
}

function categoryMatchesTokens(cat: (typeof categories)[number], tokens: string[]): boolean {
  if (tokens.length === 0) return false
  const surfaces = [cat.name.toLowerCase(), ...cat.keywords.map(k => k.toLowerCase())]
  return tokens.every(token =>
    surfaces.some(surface => {
      if (surface === token || surface.startsWith(token)) return true
      // Whole-word start inside a phrase, e.g. "wash" in "car wash".
      return new RegExp(`(^|[^a-z0-9])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(surface)
    })
  )
}

function categoryHintsFor(qLower: string): Set<string> {
  const hints = new Set<string>()
  const tokens = meaningfulTokens(qLower)
  const matchedCat = matchCategory(qLower)

  // Single-word searches can safely widen to the matched category and any
  // partial category/keyword name (e.g. "elect" -> Electrician).
  if (tokens.length <= 1) {
    if (matchedCat !== 'Other') hints.add(matchedCat)
    if (qLower.length >= 3) {
      for (const cat of categories) {
        if (cat.name === 'Other') continue
        const nameLower = cat.name.toLowerCase()
        if (nameLower.includes(qLower)) {
          hints.add(cat.name)
          continue
        }
        if (cat.keywords.some(k => k.toLowerCase().startsWith(qLower))) {
          hints.add(cat.name)
        }
      }
    }
    return hints
  }

  // Multi-word searches: only widen to a category when every meaningful word
  // fits that category. "driving school" must not return every school just
  // because "school" appears in Education & Tutoring.
  for (const cat of categories) {
    if (cat.name === 'Other') continue
    if (categoryMatchesTokens(cat, tokens)) hints.add(cat.name)
  }
  return hints
}

// Live home-page search: returns full company cards + matching products for the
// search bar as the visitor types. Keep this endpoint cheap (no AI calls) so it
// stays fast on every keystroke.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get('q') || '')
    .replace(/[,(){}%'\"\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!q) {
    return NextResponse.json({ businesses: [], items: [] })
  }

  const qLower = q.toLowerCase()
  const cached = searchCache.get(qLower)
  if (cached && cached.expires > Date.now()) {
    return NextResponse.json({ businesses: cached.businesses, items: cached.items })
  }

  const supabase = getSupabase()
  const categoryHints = categoryHintsFor(qLower)

  const businessConditions = [
    `name.ilike.%${q}%`,
    `bio.ilike.%${q}%`,
    `city.ilike.%${q}%`,
    `area.ilike.%${q}%`,
  ]
  for (const cat of categoryHints) businessConditions.push(`category.cs.{${cat}}`)

  const itemConditions = [
    `name.ilike.%${q}%`,
    `description.ilike.%${q}%`,
    `brand.ilike.%${q}%`,
  ]
  for (const cat of categoryHints) itemConditions.push(`category.eq.${cat}`)

  const [businessRes, itemRes] = await Promise.all([
    supabase
      .from('businesses')
      .select(`${BUSINESS_CARD_COLUMNS}, site_content`)
      .eq('verified', true)
      .eq('payment_status', 'active')
      .or(businessConditions.join(','))
      .order('rating', { ascending: false })
      .limit(BUSINESS_LIMIT),
    supabase
      .from('business_items')
      .select('id, business_id, name, slug, price, image_url, is_active, businesses!inner(name, slug, city)')
      .eq('is_active', true)
      .eq('businesses.payment_status', 'active')
      .or(itemConditions.join(','))
      .limit(ITEM_LIMIT),
  ])

  if (businessRes.error) console.error('[search/live] businesses failed:', businessRes.error.message)
  if (itemRes.error) console.error('[search/live] items failed:', itemRes.error.message)

  const items = (itemRes.data || []) as unknown as BusinessItem[]
  const businesses = (businessRes.data || []) as unknown as Array<Business & { site_content?: unknown }>
  const seen = new Set(businesses.map(b => b.id))

  // A product match should still surface the company that sells it.
  const extraIds = Array.from(
    new Set(items.map(item => item.business_id).filter((id): id is string => !!id && !seen.has(id)))
  ).slice(0, Math.max(BUSINESS_LIMIT - businesses.length, 0))

  if (extraIds.length > 0) {
    const { data: itemBusinesses, error: extraError } = await supabase
      .from('businesses')
      .select(`${BUSINESS_CARD_COLUMNS}, site_content`)
      .eq('verified', true)
      .eq('payment_status', 'active')
      .in('id', extraIds)
    if (extraError) console.error('[search/live] product businesses failed:', extraError.message)
    for (const business of (itemBusinesses || []) as unknown as Array<Business & { site_content?: unknown }>) {
      if (!seen.has(business.id)) {
        businesses.push(business)
        seen.add(business.id)
      }
    }
  }

  // Resolve covers without listing storage here: live search must answer fast
  // on every keystroke. The card falls back to the same hero/gallery/category
  // image order, using the site_content already loaded above.
  const withCovers = businesses.slice(0, BUSINESS_LIMIT).map(business => {
    const blocks = parseSiteContent(business.site_content)
    const cover =
      blocks.visuals?.hero ||
      blocks.gallery?.[0] ||
      getCategoryImage(business.category) ||
      FALLBACK_BUSINESS_COVER
    return { ...business, cover_image: cover }
  })

  // Only cache complete, error-free responses.
  if (!businessRes.error && !itemRes.error) {
    if (searchCache.size >= CACHE_MAX) {
      const oldestKey = searchCache.keys().next().value
      if (oldestKey) searchCache.delete(oldestKey)
    }
    searchCache.set(qLower, {
      businesses: withCovers,
      items,
      expires: Date.now() + CACHE_TTL_MS,
    })
  }

  return NextResponse.json({
    businesses: withCovers,
    items,
  })
}
