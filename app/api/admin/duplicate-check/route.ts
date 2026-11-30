import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/admin-auth'
import { findListingsByPhone } from '@/lib/duplicate-listing'

// Live duplicate check for manual registration: the moment a number is typed
// (or a photo is analysed) the dashboard asks here, so an agent sees the
// existing listing before filling in the rest of the form.
export async function GET(request: Request) {
  if (!isAdmin()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const phones = [url.searchParams.get('phone'), url.searchParams.get('owner')]
    .filter((value): value is string => Boolean(value && value.trim()))
  const excludeId = url.searchParams.get('exclude') || undefined

  if (phones.length === 0) {
    return NextResponse.json({ duplicates: [], blocked: false })
  }

  const seen = new Set<string>()
  const duplicates = []
  for (const phone of phones) {
    for (const match of await findListingsByPhone(phone, excludeId)) {
      if (seen.has(match.id)) continue
      seen.add(match.id)
      duplicates.push(match)
    }
  }

  return NextResponse.json({ duplicates, blocked: duplicates.length > 0 })
}
