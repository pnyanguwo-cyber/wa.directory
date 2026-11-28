import { NextResponse } from 'next/server'
import { timingSafeEqual, createHash } from 'node:crypto'
import { createHandover } from '@/lib/support-handover'

// Called by the WhatsApp bot when it recognises it is not getting through:
// an owner asking about their own listing, the same question three times, a
// complaint, or an explicit "let me talk to a person".
//
// Auth: shared secret so the public internet cannot create handovers.
// Set BOT_HANDOVER_SECRET here and in the bot's deployment.

function authorized(request: Request): boolean {
  const expected = process.env.BOT_HANDOVER_SECRET
  if (!expected) return false
  const given = request.headers.get('x-bot-secret') || ''
  // Hash both sides so the comparison is constant-time and length-agnostic.
  const a = createHash('sha256').update(given).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  if (!process.env.BOT_HANDOVER_SECRET) {
    return NextResponse.json(
      { error: 'BOT_HANDOVER_SECRET is not set on this deployment' },
      { status: 503 }
    )
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: { phone?: string; reason?: string; note?: string; replyToUser?: boolean } = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const result = await createHandover({
    phone: body.phone || '',
    reason: body.reason,
    note: body.note,
    source: 'bot',
    replyToUser: body.replyToUser !== false,
  })

  if (!result.ok) {
    return NextResponse.json({ error: result.error || 'Handover failed' }, { status: 400 })
  }

  return NextResponse.json({ ok: true, id: result.id, business: result.businessName || null })
}
