import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { getAdminChat, listAdminChats, sendAdminReply, updateChat, type ChatAction } from '@/lib/chat-server'
import { openHandoverCount } from '@/lib/support-handover'
import { undeliveredCount } from '@/lib/verification-log'

const ACTIONS: ChatAction[] = [
  'read',
  'resolve',
  'reopen',
  'archive',
  'unarchive',
  'block',
  'unblock',
]

export async function GET(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const params = new URL(request.url).searchParams
    // Lightweight poll for the nav badge: numbers only, no transcripts.
    if (params.get('summary')) {
      const threads = await listAdminChats()
      return NextResponse.json({
        unread: threads.reduce((total, thread) => total + (thread.unreadCount || 0), 0),
        chats: threads.filter(thread => thread.unread).length,
        // Handovers are the other thing that needs a person right now, so the
        // same 10s poll drives their badge and chime.
        handovers: await openHandoverCount(),
        held: threads.filter(thread => thread.held).length,
        // Verification messages Meta never delivered: relay-worthy work, so it
        // rides the same 10s poll as unread chats and handovers.
        undelivered: await undeliveredCount(),
      })
    }
    const phone = params.get('phone') || ''
    const before = params.get('before') || ''
    if (phone) {
      const detail = await getAdminChat(phone, before)
      if (!detail) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      return NextResponse.json({ detail })
    }
    const threads = await listAdminChats()
    return NextResponse.json({ threads })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not load conversations' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const phone = typeof body.phone === 'string' ? body.phone : ''
    const message = typeof body.message === 'string' ? body.message : ''
    const result = await sendAdminReply(phone, message)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const phone = typeof body.phone === 'string' ? body.phone : ''
    const action = body.action as ChatAction
    if (!phone || !ACTIONS.includes(action)) {
      return NextResponse.json({ error: 'phone and a valid action are required' }, { status: 400 })
    }
    const result = await updateChat('admin', phone, action)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
