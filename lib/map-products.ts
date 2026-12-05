import { getSupabase } from '@/lib/supabase-server'
import type { BusinessItem } from '@/types'

// One showcase product per business for the map pins.
//
// The map shows what a seller actually sells: their uploaded product photo
// replaces the category glyph. Products mode already ships the seller's items
// with the page, but the default map only loads businesses — so this module
// attaches the same showcase product to those rows in one batched pass instead
// of one query per pin.

export const MAP_PRODUCT_COLUMNS =
  'id, business_id, name, slug, price, currency_code, price_type, availability_status, category, image_url, created_at'

// PostgREST URLs have a length ceiling, so ids are asked for in chunks.
const ID_CHUNK = 100

function hasPhoto(product: BusinessItem | null | undefined): boolean {
  return !!product?.image_url && String(product.image_url).trim() !== ''
}

/**
 * Showcase product for a seller: the first product that has a photo (so the map
 * can show the thing itself), otherwise the newest product.
 */
export function showcaseProduct(products?: BusinessItem[] | null): BusinessItem | null {
  if (!products || products.length === 0) return null
  return products.find(hasPhoto) || products[0] || null
}

/** Batched lookup of the showcase product for a page of businesses. */
export async function mapProductMap(
  businessIds: string[]
): Promise<Record<string, BusinessItem>> {
  const ids = Array.from(new Set((businessIds || []).filter(Boolean)))
  const byBusiness: Record<string, BusinessItem> = {}
  if (ids.length === 0) return byBusiness

  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK))

  const rows = await Promise.all(
    chunks.map(async chunk => {
      const { data } = await getSupabase()
        .from('business_items')
        .select(MAP_PRODUCT_COLUMNS)
        .in('business_id', chunk)
        .eq('is_active', true)
        .or('status.eq.active,status.is.null')
        .order('created_at', { ascending: false })
      return (data || []) as unknown as BusinessItem[]
    })
  )

  // Newest first, but a product with a photo always wins: the map is a visual
  // surface, so a photographed item beats a newer photo-less one.
  for (const row of rows.flat()) {
    const key = String(row.business_id || '')
    if (!key) continue
    const current = byBusiness[key]
    if (!current || (!hasPhoto(current) && hasPhoto(row))) byBusiness[key] = row
  }

  return byBusiness
}
