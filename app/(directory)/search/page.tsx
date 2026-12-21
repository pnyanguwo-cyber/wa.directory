import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { logActivity } from '@/lib/activity-log'
import { getSupabase } from '@/lib/supabase-server'
import { BUSINESS_CARD_COLUMNS } from '@/lib/business-select'
import BusinessCard from '@/components/business-card'
import ItemCard from '@/components/item-card'
import ImpressionPing from '@/components/impression-ping'
import FilterBar from '@/components/filter-bar'
import SkeletonCard from '@/components/skeleton-card'
import DiscoveryModeSwitch from '@/components/discovery-mode-switch'
import ProductResults from '@/components/product-results'
import ProductSearchByImage from '@/components/product-search-by-image'
import { categories, matchCategory, categoryHintsFor } from '@/data/categories'
import { expandSearchQuery } from '@/lib/gemini'
import { searchVariants, preferredVariant } from '@wa-directory/shared'
import { orderSearchResults } from '@/lib/ranking'
import { withBusinessCovers } from '@/lib/business-cover'
import { zimbabweCities } from '@/data/zimbabwe-locations'
import type { Business, BusinessItem } from '@/types'

export const dynamic = 'force-dynamic'

const RESULT_LIMIT = 100

function findCityInQuery(q: string): string {
  const lower = q.toLowerCase()
  for (const c of zimbabweCities) {
    if (lower.includes(c.name.toLowerCase())) return c.name
  }
  return ''
}

export async function generateMetadata({ searchParams }: { searchParams: { q?: string } }): Promise<Metadata> {
  const q = searchParams.q || ''
  return {
    title: q ? `Search: ${q} in Zimbabwe | WA Directory` : 'Browse Businesses | WA Directory',
    description: q ? `Find ${q} services on WhatsApp in Zimbabwe.` : 'Browse all businesses listed on WA Directory.',
    // Search result pages are generated per query: endless near-duplicates that
    // waste crawl budget. They stay followable but out of the index.
    alternates: { canonical: '/search' },
    robots: { index: false, follow: true },
  }
}

async function SearchResults({ q, verified, sort, match }: { q: string; verified: boolean; sort: string; match: string }) {
  const supabase = getSupabase()
  const conditions: string[] = []
  const relatedCats = new Set<string>()
  // Spelling variants (fertiliser/fertilizer, tyre/tire…) plus AI-suggested
  // synonyms widen the match. The exact-spelling hit count is kept so the
  // page can tell a corrected search apart from a normal one.
  const cleanQ = (q || '').replace(/[,(){}%]/g, ' ').trim()
  const variants = cleanQ ? searchVariants(cleanQ) : []
  const exactConditions: string[] = []
  let exactCount: number | null = null
  const wantsRelated = match === 'related'

  if (cleanQ) {
    const qLower = cleanQ.toLowerCase()
    exactConditions.push(`name.ilike.%${cleanQ}%`, `bio.ilike.%${cleanQ}%`)
    const categoryHints = categoryHintsFor(cleanQ)
    for (const cat of categoryHints) {
      // Only an actual category name counts as an exact hit — a keyword-guessed
      // category (fertilizer → Farming & Agriculture) is a widening, so counting
      // it here would hide the "showing results for fertiliser" correction.
      if (cat.toLowerCase() === qLower) {
        exactConditions.push(`category.cs.{${cat}}`)
      } else {
        conditions.push(`category.cs.{${cat}}`)
      }
    }
    conditions.push(...exactConditions)

    for (const variant of variants) {
      conditions.push(`name.ilike.%${variant}%`, `bio.ilike.%${variant}%`)
      for (const variantCat of categoryHintsFor(variant)) {
        if (!categoryHints.has(variantCat)) conditions.push(`category.cs.{${variantCat}}`)
      }
    }

    // Related/expanded terms only run when the visitor asks for Similar
    // categories, so a specific business search stays exact.
    if (wantsRelated) {
      const related = await expandSearchQuery(cleanQ)
      for (const term of related) {
        const cat = matchCategory(term)
        if (cat !== 'Other') relatedCats.add(cat)
      }
      Array.from(relatedCats).forEach(cat => {
        conditions.push(`category.cs.{${cat}}`)
      })
      // Synonyms the model suggested also match names/descriptions.
      related.slice(0, 3).forEach(term => {
        const t = term.toLowerCase().replace(/[,(){}%]/g, ' ').trim()
        if (t.length >= 3 && t !== cleanQ) conditions.push(`name.ilike.%${t}%`)
      })
    }
  }

  let dataQuery = supabase.from('businesses').select(`${BUSINESS_CARD_COLUMNS}, site_content`).eq('payment_status', 'active')
  let countQuery = supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('payment_status', 'active')

  if (verified) {
    dataQuery = dataQuery.eq('verified', true)
    countQuery = countQuery.eq('verified', true)
  }
  if (conditions.length > 0) {
    const orFilter = conditions.join(',')
    dataQuery = dataQuery.or(orFilter)
    countQuery = countQuery.or(orFilter)
  }

  if (sort === 'newest') {
    dataQuery = dataQuery.order('created_at', { ascending: false })
  } else {
    dataQuery = dataQuery.order('rating', { ascending: false })
  }
  dataQuery = dataQuery.limit(RESULT_LIMIT)

  // Item search runs alongside the business queries (no dependency between
  // them), so every search costs one parallel round instead of two.
  const itemsQuery = q && q.trim()
    ? supabase
        .from('business_items')
        .select('id, business_id, name, slug, price, image_url, is_active, businesses!inner(name, slug, city)')
        .eq('is_active', true)
        .eq('businesses.payment_status', 'active')
        .or([cleanQ, ...variants].map(v => `name.ilike.%${v}%`).join(','))
        .limit(20)
    : null

  // Exact-spelling count: only needed when variants exist, and only to
  // decide whether to show "No results for X. Showing results for Y."
  const exactQuery = cleanQ && variants.length > 0
    ? supabase
        .from('businesses')
        .select('id', { count: 'exact', head: true })
        .eq('payment_status', 'active')
        .or(exactConditions.join(','))
    : null

  const [{ data: rawBusinesses }, { count }, itemsRes, exactRes] = await Promise.all([
    dataQuery,
    countQuery,
    itemsQuery,
    exactQuery,
  ])
  const items = ((itemsRes?.data || []) as unknown as BusinessItem[]) || []
  exactCount = exactRes ? exactRes.count ?? 0 : null

  const total = count ?? rawBusinesses?.length ?? 0
  const matchedCategory = matchCategory(q)
  const city = findCityInQuery(q)
  const ordered = rawBusinesses
    ? await orderSearchResults(rawBusinesses, matchedCategory !== 'Other' ? matchedCategory : (q || 'browse'), city, q || (sort || 'default'))
    : []
  // Same cover order as the business's portfolio/website hero.
  const businesses = await withBusinessCovers(ordered)

  // Which spelling we actually searched, when the typed one found nothing.
  const correctedTo = cleanQ && total > 0 && exactCount === 0
    ? preferredVariant(cleanQ, businesses.map(b => b.name)) || variants[0] || null
    : null

  // Match-type filter: tag each result with how it matched the query
  // (mirrors the .or() conditions above) and narrow the ranked list.
  const ql = q.toLowerCase()
  const matchFiltered = q && match !== 'all'
  const allowedCategories = categoryHintsFor(q)
  const shown = matchFiltered
    ? businesses.filter(b => {
        if (match === 'name') return (b.name || '').toLowerCase().includes(ql)
        if (match === 'description') return (b.bio || '').toLowerCase().includes(ql)
        if (match === 'category') return (b.category || []).some(c => allowedCategories.has(c))
        if (match === 'related') return (b.category || []).some(c => relatedCats.has(c))
        return true
      })
    : businesses
  const displayTotal = matchFiltered ? shown.length : total

  // A dead end is the worst outcome for a buyer. When nothing matches, fetch a
  // handful of businesses that ARE live so the page still has somewhere to go.
  // Only runs on the empty path, so normal searches keep one round of queries.
  let suggestions: Business[] = []
  if (displayTotal === 0) {
    const { data } = await supabase
      .from('businesses')
      .select(BUSINESS_CARD_COLUMNS)
      .eq('payment_status', 'active')
      .order('rating', { ascending: false })
      .limit(6)
    suggestions = await withBusinessCovers((data || []) as Business[])
  }

  return (
    <>
      <FilterBar total={displayTotal} query={q} />
      {correctedTo && (
        <div className="mb-5 rounded-2xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-sm text-text-primary">
          No results for <strong>&ldquo;{cleanQ}&rdquo;</strong> in that spelling — showing results for{' '}
          <Link
            href={`/search?q=${encodeURIComponent(correctedTo)}`}
            className="font-semibold text-whatsapp-700 hover:underline"
          >
            &ldquo;{correctedTo}&rdquo;
          </Link>
          .
        </div>
      )}
      {displayTotal === 0 ? (
        <div className="py-10">
          <div className="text-center">
            <div className="bg-surface w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-text-primary mb-1">
              {q ? <>No results for &ldquo;{q}&rdquo;</> : 'No results found'}
            </h2>
            <p className="text-text-secondary text-sm">
              {matchFiltered
                ? 'No businesses matched that match type — try “All matches”.'
                : 'Don’t leave empty-handed — here are live listings and categories you can browse instead.'}
            </p>
            {!matchFiltered && variants.length > 0 && (
              <p className="text-text-secondary text-sm mt-3">
                Did you mean{' '}
                {variants.slice(0, 3).map((v, i) => (
                  <span key={v}>
                    {i > 0 && (i === variants.slice(0, 3).length - 1 ? ' or ' : ', ')}
                    <Link href={`/search?q=${encodeURIComponent(v)}`} className="font-semibold text-whatsapp-700 hover:underline">
                      “{v}”
                    </Link>
                  </span>
                ))}
                ?
              </p>
            )}
          </div>

          {suggestions.length > 0 && (
            <div className="mt-10">
              <h3 className="text-base font-bold text-text-primary mb-3">Available right now</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {suggestions.map(b => (
                  <BusinessCard key={b.id} business={b} />
                ))}
              </div>
            </div>
          )}

          {!matchFiltered && (
            <div className="mt-8">
              <h3 className="text-base font-bold text-text-primary mb-3">Popular categories</h3>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter(c => !c.special && c.name !== matchedCategory)
                  .slice(0, 10)
                  .map(c => (
                    <Link
                      key={c.name}
                      href={`/search?q=${encodeURIComponent(c.name)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-text-secondary shadow-sm transition-all hover:-translate-y-0.5 hover:border-whatsapp-300/60 hover:text-text-primary"
                    >
                      <span aria-hidden="true">{c.icon}</span>
                      {c.name}
                    </Link>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <ImpressionPing businesses={shown} category={matchedCategory !== 'Other' ? matchedCategory : ''} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {shown.map(b => (
              <BusinessCard key={b.id} business={b} />
            ))}
          </div>
          {q && items.length > 0 && (
            <div className="mt-6">
              <h3 className="text-lg font-bold text-text-primary mb-3">Items</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {items.map(item => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

function SearchSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <div className="skeleton h-5 w-48 rounded" />
        <div className="flex gap-2">
          <div className="skeleton h-8 w-20 rounded-full" />
          <div className="skeleton h-8 w-20 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {[1, 2, 3, 4].map(i => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  )
}

const MATCH_TYPES = ['all', 'name', 'description', 'category', 'related'] as const

export default async function SearchPage({
  searchParams,
}: {
  searchParams: {
    q?: string
    verified?: string
    sort?: string
    match?: string
    mode?: string
    category?: string
    availability?: string
    page?: string
  }
}) {
  const q = searchParams.q || ''
  const verified = searchParams.verified === 'true'
  const sort = searchParams.sort || 'rating'
  const match = (MATCH_TYPES as readonly string[]).includes(searchParams.match || '')
    ? (searchParams.match as string)
    : 'all'

  // One shell, three modes. `all` is the default so old links and shared
  // URLs keep resolving to the directory they were built for.
  const mode = (searchParams.mode === 'products' ? 'products' : searchParams.mode === 'services' ? 'services' : 'all') as 'all' | 'products' | 'services'
  const page = Math.max(Number.parseInt(searchParams.page || '1', 10) || 1, 1)
  const category = searchParams.category || ''
  const availability = searchParams.availability || ''

  // Live activity: what buyers actually type into directory search. Only the
  // first page of a real visit — pagination and crawlers would swamp the feed.
  if (q.trim() && page === 1) {
    try {
      const ua = headers().get('user-agent') || ''
      if (!/bot|crawl|spider|slurp|preview|headless/i.test(ua)) {
        await logActivity({
          kind: 'search_web',
          channel: 'web',
          actor: 'Buyer',
          summary: `searched \u201c${q.trim().slice(0, 80)}\u201d`,
          detail: {
            query: q.trim().slice(0, 200),
            mode,
            ...(category ? { category } : {}),
          },
        })
      }
    } catch {
      // The feed must never block a search.
    }
  }

  const modeHref = (next: 'all' | 'products' | 'services') => {
    const params = new URLSearchParams()
    if (next === 'products') params.set('mode', 'products')
    if (next === 'services') params.set('mode', 'services')
    if (q) params.set('q', q)
    if ((next === 'products' || next === 'all') && category) params.set('category', category)
    if ((next === 'products' || next === 'all') && availability) params.set('availability', availability)
    if (next === 'services' && verified) params.set('verified', 'true')
    if (next === 'services' && sort !== 'rating') params.set('sort', sort)
    const query = params.toString()
    return query ? `/search?${query}` : '/search'
  }

  return (
    <div className={`${mode === 'products' ? 'max-w-5xl' : 'max-w-4xl'} mx-auto px-4 py-8`}>
      <div className="flex justify-center mb-4">
        <DiscoveryModeSwitch
          mode={mode}
          allHref={modeHref('all')}
          productsHref={modeHref('products')}
          servicesHref={modeHref('services')}
        />
      </div>
      <div className="bg-gradient-to-br from-white/85 via-white/80 to-whatsapp-50/20 backdrop-blur-xl rounded-3xl border border-white/70 shadow-soft-lift p-6 sm:p-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-whatsapp-500 to-whatsapp-600 text-white rounded-full px-4 py-2 text-sm font-medium shadow-sm hover:from-whatsapp-600 hover:to-whatsapp-700 transition-all mb-4"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Back to Home
        </Link>
        {mode === 'products' ? (
          <div className="space-y-5">
            <ProductSearchByImage />
            <Suspense fallback={<SearchSkeleton />}>
              <ProductResults q={q} category={category} availability={availability} page={page} />
            </Suspense>
          </div>
        ) : (
          <Suspense fallback={<SearchSkeleton />}>
            <SearchResults q={q} verified={verified} sort={sort} match={match} />
          </Suspense>
        )}
      </div>
    </div>
  )
}
