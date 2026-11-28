import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { adminGuard } from '@/lib/admin-auth'
import { ADMIN_ACTOR_COOKIE, adminOperators } from '@/lib/admin-actor'
import { digitsOnly } from '@/lib/phone'

// The dashboard has one shared password, so nothing identified the person
// behind a click. This endpoint lists the WhatsApp admin numbers the bot
// already trusts and remembers which one is at the keyboard, so every
// approval, rejection and listing edit can name who did it.

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied
  const current = digitsOnly(cookies().get(ADMIN_ACTOR_COOKIE)?.value || '')
  return NextResponse.json({ operators: await adminOperators(), current })
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied
  const body = await request.json().catch(() => null)
  const phone = digitsOnly(String((body as { phone?: unknown } | null)?.phone || ''))
  const operators = await adminOperators()
  if (phone && !operators.some(operator => operator.phone === phone)) {
    return NextResponse.json({ error: 'That number is not an admin number.' }, { status: 400 })
  }
  const res = NextResponse.json({ ok: true, current: phone })
  res.cookies.set(ADMIN_ACTOR_COOKIE, phone, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  return res
}
