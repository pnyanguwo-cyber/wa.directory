import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'

export const runtime = 'nodejs'

// Admin transcript images: WhatsApp inbound photos are stored as Meta media
// ids (they expire in ~30 days and need the access token to fetch), so the
// chat view streams them through here instead of showing a broken <img>.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = adminGuard()
  if (denied) return denied

  const token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!token) return NextResponse.json({ error: 'WhatsApp is not configured' }, { status: 503 })

  const { id } = await params
  if (!/^[A-Za-z0-9_-]{4,120}$/.test(id || '')) {
    return NextResponse.json({ error: 'Bad media id' }, { status: 400 })
  }

  try {
    const metaRes = await fetch(`https://graph.facebook.com/v18.0/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!metaRes.ok) {
      return NextResponse.json({ error: `Media unavailable (${metaRes.status})` }, { status: 404 })
    }
    const meta = (await metaRes.json()) as { url?: string; mime_type?: string }

    // Audio players need a total size before they will show a duration or let
    // the admin scrub, and a plain stream has none. Pass the size and any
    // byte-range request through so voice notes behave like real files.
    const download = new URL(request.url).searchParams.get('download') === '1'
    const range = download ? null : request.headers.get('range')

    const bin = await fetch(meta.url || '', {
      headers: {
        Authorization: `Bearer ${token}`,
        ...(range ? { range } : {}),
      },
    })
    if (!bin.ok || !bin.body) {
      return NextResponse.json({ error: 'Could not download media' }, { status: 502 })
    }

    const mime = meta.mime_type || 'image/jpeg'
    const ext = mime.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg'
    // ?download=1 turns the same stream into an attachment so the admin can
    // keep a copy as evidence instead of only viewing it inline.
    const length = bin.headers.get('content-length')
    const contentRange = bin.headers.get('content-range')
    const acceptRanges = bin.headers.get('accept-ranges')

    return new NextResponse(bin.body, {
      status: bin.status === 206 ? 206 : 200,
      headers: {
        'content-type': mime,
        ...(length ? { 'content-length': length } : {}),
        ...(contentRange ? { 'content-range': contentRange } : {}),
        ...(acceptRanges ? { 'accept-ranges': acceptRanges } : {}),
        ...(download
          ? { 'content-disposition': `attachment; filename="whatsapp-${id}.${ext}"` }
          : {}),
        // Media ids are long-lived enough for a chat view; keep the browser
        // from re-fetching on every poll.
        'cache-control': 'private, max-age=3600',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Could not load media' }, { status: 502 })
  }
}
