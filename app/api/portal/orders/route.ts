import { NextResponse } from 'next/server'
import { getActingPortalBusiness } from '@/lib/portal'
import { getSupabase } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

// Owner's own order book. Rows are keyed to the listing (biz_id), so the
// signed portal cookie alone decides whose orders are returned.
//
// buyer_phone is deliberately NOT selected: a buyer's number is only shared
// after the owner accepts the order in WhatsApp, never by reading the portal.
const ORDER_COLUMNS = 'id, token, lines, note, city, status, pushed_via, clicks, created_at, closed_at'
const STATUSES = ['open', 'sent', 'claimed', 'closed']

export async function GET() {
  const session = await getActingPortalBusiness()
  if (!session) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })

  const { data, error } = await getSupabase()
    .from('supply_orders')
    .select(ORDER_COLUMNS)
    .eq('biz_id', session.business.id)
    .in('status', STATUSES)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const orders = data || []
  return NextResponse.json({
    orders,
    counts: {
      open: orders.filter(o => o.status === 'open').length,
      claimed: orders.filter(o => o.status === 'claimed').length,
    },
  })
}
