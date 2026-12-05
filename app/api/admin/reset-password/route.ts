import { NextResponse } from 'next/server'
import { adminGuard, verifyAdminPassword } from '@/lib/admin-auth'
import { getBotSetting, setBotSetting } from '@/lib/bot-settings'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const denied = adminGuard()
    if (denied) return denied

    const { currentPassword, newPassword } = await request.json()

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Current and new password are required' },
        { status: 400 }
      )
    }

    // Verify current password
    const currentValid = await verifyAdminPassword(currentPassword)
    if (!currentValid) {
      return NextResponse.json(
        { success: false, error: 'Current password is incorrect' },
        { status: 401 }
      )
    }

    // Store the new plaintext password in bot_settings (it will be verified on next login)
    await setBotSetting('admin_password', newPassword)

    return NextResponse.json({ success: true, message: 'Admin password reset successfully' })
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 })
  }
}