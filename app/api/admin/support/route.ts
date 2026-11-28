import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { listHandovers, resolveHandover } from '@/lib/support-handover'

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  try {
    return NextResponse.json({ handovers: await listHandovers() })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Could not load handovers'
    return NextResponse.json(
      {
        error:
          /schema cache|does not exist/i.test(message)
            ? 'The handovers table is missing. Run supabase/migrations/045_support_handovers.sql against this database, then reload.'
            : message,
      },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  let body: { id?: string; resolution?: string } = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  if (!body.id) return NextResponse.json({ error: 'A handover id is required' }, { status: 400 })

  const result = await resolveHandover(String(body.id), body.resolution || '')
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 500 })
  return NextResponse.json({ ok: true })
}
