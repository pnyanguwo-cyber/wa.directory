import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

// Cursor-paged read of the activity stream for the floating admin feed.
//   GET /api/admin/activity            → latest page
//   GET /api/admin/activity?after=123  → only rows newer than 123
export async function GET(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const { searchParams } = new URL(request.url)
  const after = Math.max(0, Number.parseInt(searchParams.get('after') || '0', 10) || 0)
  const before = Math.max(0, Number.parseInt(searchParams.get('before') || '0', 10) || 0)
  const limit = Math.min(200, Math.max(1, Number.parseInt(searchParams.get('limit') || '60', 10) || 60))

  try {
    let query = getSupabase()
      .from('activity_events')
      .select('id, kind, channel, actor, business_id, business_name, summary, detail, created_at')
      .order('id', { ascending: false })
      .limit(limit)
    if (after > 0) query = query.gt('id', after)
    else if (before > 0) query = query.lt('id', before)

    const { data, error } = await query
    if (error) {
      return NextResponse.json({ events: [], cursor: after, error: error.message }, { status: 200 })
    }

    const events = (data || []) as { id: number }[]
    return NextResponse.json({
      events,
      // Highest id seen, so the next poll asks only for what is new.
      cursor: events.length ? Number(events[0].id) : after,
      now: new Date().toISOString(),
    })
  } catch {
    return NextResponse.json({ events: [], cursor: after }, { status: 200 })
  }
}
