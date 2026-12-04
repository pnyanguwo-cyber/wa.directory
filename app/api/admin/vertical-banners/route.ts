import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { adminGuard } from '@/lib/admin-auth'
import {
  MAX_VERTICAL_BANNERS,
  getVerticalBanners,
  newVerticalBannerId,
  normalizeVerticalBanner,
  setVerticalBanners,
} from '@/lib/vertical-banners'

function refresh() {
  try {
    revalidatePath('/')
  } catch {
    // Outside a request scope the 30s home-page revalidate catches up.
  }
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied
  const banners = await getVerticalBanners()
  return NextResponse.json({ banners, max: MAX_VERTICAL_BANNERS })
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const current = await getVerticalBanners()
    if (current.length >= MAX_VERTICAL_BANNERS) {
      return NextResponse.json(
        { error: `You can keep up to ${MAX_VERTICAL_BANNERS} vertical banners. Delete one first.` },
        { status: 409 },
      )
    }

    const banner = normalizeVerticalBanner({
      ...(body || {}),
      id: newVerticalBannerId(),
      created_at: new Date().toISOString(),
    })
    if (!banner) {
      return NextResponse.json({ error: 'Add a title, text or image first' }, { status: 400 })
    }

    const banners = [banner, ...current]
    if (!(await setVerticalBanners(banners))) {
      return NextResponse.json({ error: 'Could not save the banner' }, { status: 500 })
    }

    refresh()
    return NextResponse.json({ ok: true, banner, banners })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const id = typeof body?.id === 'string' ? body.id : ''
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const current = await getVerticalBanners()
    const existing = current.find(banner => banner.id === id)
    if (!existing) return NextResponse.json({ error: 'Banner not found' }, { status: 404 })

    const updated = normalizeVerticalBanner({ ...existing, ...(body || {}), id })
    if (!updated) {
      return NextResponse.json({ error: 'Add a title, text or image first' }, { status: 400 })
    }

    const banners = current.map(banner => (banner.id === id ? updated : banner))
    if (!(await setVerticalBanners(banners))) {
      return NextResponse.json({ error: 'Could not save the banner' }, { status: 500 })
    }

    refresh()
    return NextResponse.json({ ok: true, banner: updated, banners })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

export async function DELETE(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json()
    const id = typeof body?.id === 'string' ? body.id : ''
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const current = await getVerticalBanners()
    const banners = current.filter(banner => banner.id !== id)
    if (banners.length === current.length) {
      return NextResponse.json({ error: 'Banner not found' }, { status: 404 })
    }

    if (!(await setVerticalBanners(banners))) {
      return NextResponse.json({ error: 'Could not delete the banner' }, { status: 500 })
    }

    refresh()
    return NextResponse.json({ ok: true, banners })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
