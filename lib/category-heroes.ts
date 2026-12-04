import { getSupabase } from '@/lib/supabase-server'

// Default website covers, managed per category in the admin portal.
//
// A generated site with no hero of its own used to show one hardcoded photo
// per category. Admins can now drop a collection of covers into a category, and
// each site picks one from that collection — deterministically, from its own
// id, so the same business keeps the same photo between renders instead of
// changing every rebuild.
//
// The collection lives in the public 'categories' storage bucket at
// heroes/<category-slug>/<file>, which needs no schema of its own and is
// already served from the same CDN as the category photos.

export const HERO_BUCKET = 'categories'
export const HERO_ROOT = 'heroes'

/** Folder-safe key for a category name ("Food & Restaurant" → food-restaurant). */
export function categoryHeroFolder(category: string): string {
  const slug = (category || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${HERO_ROOT}/${slug || 'other'}`
}

/**
 * Stable index for a site: FNV-1a over its id, so adding a cover to the pool
 * only moves sites when the list itself changes — never between requests.
 */
export function pickCategoryHero(pool: string[], seed: string): string | null {
  if (!pool.length) return null
  let hash = 2166136261
  const key = seed || pool.join(',')
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return pool[Math.abs(hash) % pool.length] || null
}

/** One category's covers, oldest name first so the order never drifts. */
export async function categoryHeroPool(category: string): Promise<string[]> {
  if (!category) return []
  const folder = categoryHeroFolder(category)
  try {
    const supabase = getSupabase()
    const { data, error } = await supabase.storage.from(HERO_BUCKET).list(folder, {
      limit: 100,
      sortBy: { column: 'name', order: 'asc' },
    })
    if (error || !data) return []
    return data
      .filter(entry => entry.name && !entry.name.startsWith('.'))
      .map(entry => supabase.storage.from(HERO_BUCKET).getPublicUrl(`${folder}/${entry.name}`).data.publicUrl)
      .filter(Boolean)
  } catch {
    return []
  }
}

/**
 * The cover a site should use when the owner has not supplied one: the first
 * of the business's categories that has covers in the pool.
 */
export async function categoryHeroFor(business: {
  id?: string | null
  slug?: string | null
  name?: string | null
  category?: string[] | null
}): Promise<string | null> {
  const categories = (business.category || []).filter((c): c is string => !!c && typeof c === 'string')
  if (!categories.length) return null

  const seed = `${business.id || business.slug || business.name || ''}`
  for (const category of categories) {
    const hero = pickCategoryHero(await categoryHeroPool(category), seed)
    if (hero) return hero
  }
  return null
}
