import { NextResponse } from 'next/server'
import { getActiveVerticalBanners } from '@/lib/vertical-banners'

export const dynamic = 'force-dynamic'

export async function GET() {
  const banners = await getActiveVerticalBanners()
  return NextResponse.json({ banners })
}
