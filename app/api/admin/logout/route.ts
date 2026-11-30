import { NextResponse } from 'next/server'
import { ADMIN_UI_COOKIE } from '@/lib/admin-auth'

export async function POST() {
  const response = NextResponse.json({ success: true })
  response.cookies.set('admin_token', '', {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  // Drop the readable flag too, or the activity feed would keep trying to
  // mount on public pages after the admin signs out.
  response.cookies.set(ADMIN_UI_COOKIE, '', {
    httpOnly: false,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  return response
}
