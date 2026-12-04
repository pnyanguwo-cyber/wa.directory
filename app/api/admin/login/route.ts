import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { signAdminToken, verifyAdminPassword, ADMIN_COOKIE, ADMIN_MAX_AGE_MS } from '@/lib/admin-auth'
import { logActivity } from '@/lib/activity-log'
import { ADMIN_UI_COOKIE } from '@/lib/admin-auth'

export async function POST(request: Request) {
  try {
    const { password } = await request.json()

    if (!process.env.ADMIN_PASSWORD || !process.env.BUSINESS_AUTH_SECRET) {
      return NextResponse.json(
        { success: false, error: 'Server misconfigured' },
        { status: 500 }
      )
    }

    const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() || ''

    if (await verifyAdminPassword(password)) {
      await logActivity({
        kind: 'admin_login',
        channel: 'admin',
        actor: 'Dashboard',
        summary: 'signed in to the admin dashboard',
        detail: ip ? { ip } : undefined,
      })
      const response = NextResponse.json({ success: true })
      response.cookies.set(ADMIN_COOKIE, signAdminToken(), {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: Math.floor(ADMIN_MAX_AGE_MS / 1000),
      })
      // Readable twin of the session cookie. It carries no authority (the
      // activity API still checks the httpOnly token); it only tells the
      // client to mount the live activity feed, so ordinary visitors never
      // poll for it. Same lifetime as the session.
      response.cookies.set(ADMIN_UI_COOKIE, '1', {
        httpOnly: false,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: Math.floor(ADMIN_MAX_AGE_MS / 1000),
      })
      return response
    }

    // A failed dashboard login is worth seeing live: repeated hits are the
    // first sign someone is guessing the shared password.
    await logActivity({
      kind: 'failed_login',
      channel: 'admin',
      actor: 'Unknown',
      summary: 'failed a dashboard sign-in (wrong password)',
      detail: ip ? { ip } : undefined,
    })
    return NextResponse.json({ success: false })
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid request' },
      { status: 400 }
    )
  }
}
