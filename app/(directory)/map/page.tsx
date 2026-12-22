import type { Metadata } from 'next'
import dynamicImport from 'next/dynamic'
import { getSupabase } from '@/lib/supabase-server'
import { BUSINESS_CARD_COLUMNS } from '@/lib/business-select'
import { CITY_COORDS, ZIMBABWE_CENTER } from '@/lib/map-locations'
import { searchSellersWithProducts, type SellerWithProducts, resolveProductCategory } from '@/lib/products'
import { mapProductMap, showcaseProduct } from '@/lib/map-products'
import type { Business, BusinessItem } from '@/types'

const BusinessMap = dynamicImport(() => import('@/components/business-map'), { ssr: false })

export const metadata: Metadata = {
  title: 'Interactive Zimbabwe Business Map | WA Directory',
  description: 'Explore verified businesses across Harare, Bulawayo, and all Zimbabwe on an interactive map. Find shops, solar installers, plumbers, clinics & chat on WhatsApp.',
  alternates: { canonical: '/map' },
}

export const dynamic = 'force-dynamic'

// Coordinates come from the listing when present; otherwise the city centre
// with a deterministic offset. Never presented as a precise address.
function withCoordinates(rows: Record<string, unknown>[]): Business[] {
  return rows
    .map((b) => {
      // Only show verified businesses on the map
      if (b.verified !== true) return null
      
      let lat = typeof b.lat === 'number' ? b.lat : Number(b.lat)
      let lng = typeof b.lng === 'number' ? b.lng : Number(b.lng)

      if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
        const cityKey = String(b.city || '').toLowerCase().trim()
        const areaKey = String(b.area || '').toLowerCase().trim()
        const locationKey = String(b.location || '').toLowerCase().trim()
        const coords =
          CITY_COORDS[cityKey] ||
          CITY_COORDS[areaKey] ||
          Object.entries(CITY_COORDS).find(([name]) => locationKey.includes(name))?.[1] ||
          // No known city: keep the business on the map near the country centre.
          ZIMBABWE_CENTER
        const hash = String(b.id || b.name)
          .split('')
          .reduce((acc, char) => acc + char.charCodeAt(0), 0)
        const spread = coords === ZIMBABWE_CENTER ? 0.35 : 0.03
        const offsetLat = ((hash % 100) / 100 - 0.5) * spread
        const offsetLng = (((hash * 17) % 100) / 100 - 0.5) * spread
        lat = coords[0] + offsetLat
        lng = coords[1] + offsetLng
      }

      const result = {
        ...b,
        lat: typeof lat === 'number' && !isNaN(lat) ? lat : null,
        lng: typeof lng === 'number' && !isNaN(lng) ? lng : null,
      } as unknown as Business | null
      return result
    })
    .filter((b): b is Business => b !== null && b.lat !== null && b.lng !== null)
}


export default async function MapPage({
  searchParams,
}: {
  searchParams: { mode?: string }
}) {
  const mode = (searchParams?.mode === 'products' ? 'products' : searchParams?.mode !== 'services' ? searchParams?.mode ?? 'all' : 'services') as 'all' | 'products' | 'services'

  let businesses: Business[] = []

  if (mode === 'products') {
    try {
      const sellers = await searchSellersWithProducts({ limit: 300 })
      const sellersWithCoords = withCoordinates(sellers as unknown as Record<string, unknown>[])

      businesses = sellersWithCoords.map(seller => {
        const products = (seller as SellerWithProducts).products || []
        const firstProduct = products[0]
        const primaryProductCategory = firstProduct?.category || ''
        const fallbackText = firstProduct?.name || primaryProductCategory
        const normalizedCategory = resolveProductCategory(primaryProductCategory, fallbackText)
        const sellerBusinessCategory = (seller.category?.[0] || '')
        // Strip nested `businesses` from products to avoid circular refs during serialization
        const cleanProducts = products.map(p => {
          const { businesses: _b, ...rest } = p as BusinessItem & { businesses?: unknown }
          return rest
        })
        return {
          ...seller,
          products: cleanProducts,
          productCategory: normalizedCategory || sellerBusinessCategory,
          // The pin shows the seller's own product photo + price.
          mapProduct: showcaseProduct(cleanProducts)
        } as Business & { productCategory: string; mapProduct: BusinessItem | null }
      })
    } catch (e) {
      console.error('Error fetching product sellers for map:', e)
    }
  } else {
    try {
      const supabase = getSupabase()
      const { data } = await supabase
        .from('businesses')
        .select(BUSINESS_CARD_COLUMNS)
        .eq('verified', true)
        .order('rating', { ascending: false })
        .limit(1000)
      businesses = withCoordinates((data || []) as unknown as Record<string, unknown>[])

      // Default map: a business that has uploaded a product shows that product
      // on its pin, so the map reads like the catalogue. Products mode already
      // carries the items, services mode stays service-led.
      if (mode === 'all' && businesses.length > 0) {
        try {
          const mapProducts = await mapProductMap(businesses.map((b) => String(b.id || '')).filter(Boolean))
          businesses = businesses.map((b) => ({
            ...b,
            mapProduct: mapProducts[String(b.id)] || null,
          } as Business & { mapProduct: BusinessItem | null }))
        } catch (e) {
          console.error('Error attaching map products:', e)
        }
      }
    } catch (e) {
      console.error('Error fetching businesses for map:', e)
    }
  }

  return (
    <div className="map-screen">
      <BusinessMap businesses={businesses} mode={mode} />
    </div>
  )
}
