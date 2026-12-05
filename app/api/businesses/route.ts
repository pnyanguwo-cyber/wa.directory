import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { BUSINESS_CARD_COLUMNS } from '@/lib/business-select'
import { withBusinessCovers } from '@/lib/business-cover'
import type { Business } from '@/types'

export const dynamic = 'force-dynamic'

const MAX_LIMIT = 50

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const limit = Math.min(Number(searchParams.get('limit')) || 12, MAX_LIMIT)
  const offset = Math.max(Number(searchParams.get('offset')) || 0, 0)
  const sort = searchParams.get('sort') === 'newest' ? 'newest' : 'rating'

  const supabase = getSupabase()

  let query = supabase
    .from('businesses')
    .select(`${BUSINESS_CARD_COLUMNS}, site_content`)
    .eq('verified', true)
    .eq('payment_status', 'active')

  if (sort === 'newest') {
    query = query.order('created_at', { ascending: false })
  } else {
    query = query.order('rating', { ascending: false })
  }

  const { data, error } = await query.range(offset, offset + limit - 1)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // "Load more" cards must match the same business's header elsewhere.
  const businesses = await withBusinessCovers((data || []) as Business[])

  return NextResponse.json({
    businesses,
    hasMore: (data?.length || 0) === limit,
  })
}
