import { getSupabase } from '@/lib/supabase-server'
import { parseSiteContent } from '@/lib/site-content'
import { getCategoryImage } from '@/data/category-images'
import { categoryHeroPool, pickCategoryHero } from '@/lib/category-heroes'

// One cover per business, used everywhere a business is previewed.
//
// A business's portfolio header and its auto-generated website both resolve
// their hero through buildSiteView(). Cards used to show a flat category photo
// instead, so the same business looked like two different businesses depending
// on where you met it. This module repeats the website's exact priority order:
//
//   custom hero visual → first gallery photo → first product photo →
//   admin-managed category cover → static category art → /wad1.webp
//
// so a card always shows the same image as the portfolio behind it.

export const FALLBACK_BUSINESS_COVER = '/wad1.webp'

export interface CoverInput {
  category?: string[] | null
  site_content?: unknown
  productPhoto?: string | null
  categoryHero?: string | null
}

/** Pure resolution — the single source of truth for the cover order. */
export function resolveBusinessCover(input: CoverInput): string {
  const blocks = parseSiteContent(input.site_content)
  return (
    blocks.visuals?.hero ||
    blocks.gallery?.[0] ||
    input.productPhoto ||
    input.categoryHero ||
    getCategoryImage(input.category) ||
    FALLBACK_BUSINESS_COVER
  )
}

// Bucket listings are cheap but a results page can span dozens of categories.
// Covers change from the admin portal, so a short TTL is enough to stop every
// render from re-listing the same folder.
const POOL_TTL_MS = 60_000
const poolCache = new Map<string, { at: number; urls: string[] }>()

async function cachedCategoryHeroPool(category: string): Promise<string[]> {
  const hit = poolCache.get(category)
  if (hit && Date.now() - hit.at < POOL_TTL_MS) return hit.urls
  const urls = await categoryHeroPool(category)
  poolCache.set(category, { at: Date.now(), urls })
  return urls
}

type CoverableBusiness = {
  id: string
  category?: string[] | null
  site_content?: unknown
}

/** Resolve covers for a whole page of businesses, batched. */
export async function businessCoverMap(
  businesses: CoverableBusiness[]
): Promise<Record<string, string>> {
  const covers: Record<string, string> = {}
  const unresolved: CoverableBusiness[] = []

  for (const business of businesses) {
    if (!business?.id) continue
    const blocks = parseSiteContent(business.site_content)
    const known = blocks.visuals?.hero || blocks.gallery?.[0]
    if (known) {
      covers[business.id] = known
    } else {
      unresolved.push(business)
    }
  }

  if (unresolved.length === 0) return covers

  // First active product photo for each business, in one query rather than one
  // per card.
  const productPhotos = new Map<string, string>()
  const ids = Array.from(new Set(unresolved.map(b => b.id)))
  // Long lists (a full Yellow Pages page) are chunked so the PostgREST URL
  // never grows past its length limit.
  const ID_CHUNK = 100
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK))

  const itemRows = await Promise.all(
    chunks.map(async chunk => {
      const { data } = await getSupabase()
        .from('business_items')
        .select('business_id, image_url, created_at')
        .in('business_id', chunk)
        .eq('is_active', true)
        .not('image_url', 'is', null)
        .order('created_at', { ascending: true })
      return (data || []) as { business_id: string; image_url: string | null }[]
    })
  )

  for (const row of itemRows.flat()) {
    if (row.business_id && row.image_url && !productPhotos.has(row.business_id)) {
      productPhotos.set(row.business_id, row.image_url)
    }
  }

  const categories = Array.from(
    new Set(unresolved.flatMap(b => (b.category || []).filter((c): c is string => !!c)))
  )
  const pools = new Map<string, string[]>()
  await Promise.all(
    categories.map(async category => {
      pools.set(category, await cachedCategoryHeroPool(category))
    })
  )

  for (const business of unresolved) {
    const seed = business.id
    let categoryHero: string | null = null
    for (const category of business.category || []) {
      const picked = pickCategoryHero(pools.get(category) || [], seed)
      if (picked) {
        categoryHero = picked
        break
      }
    }
    covers[business.id] = resolveBusinessCover({
      category: business.category,
      site_content: business.site_content,
      productPhoto: productPhotos.get(business.id) || null,
      categoryHero,
    })
  }

  return covers
}

/** Attach the resolved cover to each business for the card components. */
export async function withBusinessCovers<T extends CoverableBusiness>(
  businesses: T[]
): Promise<Array<T & { cover_image: string }>> {
  if (!businesses || businesses.length === 0) return []
  const covers = await businessCoverMap(businesses)
  return businesses.map(business => ({
    ...business,
    cover_image: covers[business.id] || resolveBusinessCover(business),
  }))
}
