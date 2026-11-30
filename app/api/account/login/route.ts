import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { setBusinessSession } from '@/lib/business-auth'
import { findBusinessesByIdentifier, getBusinessAccounts } from '@/lib/account-lookup'
import { logActivity } from '@/lib/activity-log'

export async function POST(request: Request) {
  try {
    const { phone, password, business_id } = await request.json()
    if (!phone || !password || !business_id) {
      return NextResponse.json(
        { error: 'Phone number or username, password and business are required' },
        { status: 400 }
      )
    }

    const matches = await findBusinessesByIdentifier(phone)
    const business = matches.find(match => match.id === business_id)

    if (!business) {
      return NextResponse.json(
        { error: 'That business is not linked to this phone number or username.' },
        { status: 400 }
      )
    }

    const accounts = await getBusinessAccounts([business.id])
    const account = accounts.get(business.id)

    if (!account?.password_hash) {
      return NextResponse.json({ error: 'No password set for this account yet.' }, { status: 404 })
    }
    if (account.disabled) {
      return NextResponse.json({ error: 'This account is disabled. Contact support.' }, { status: 403 })
    }
    if (!(await bcrypt.compare(password, account.password_hash))) {
      await logActivity({
        kind: 'failed_login',
        channel: 'portal',
        actor: String(phone).slice(0, 40),
        businessId: business.id,
        businessName: business.name,
        summary: 'failed a portal sign-in (wrong password)',
      })
      return NextResponse.json({ error: 'Incorrect password' }, { status: 401 })
    }

    setBusinessSession(business.id)
    await logActivity({
      kind: 'portal_login',
      channel: 'portal',
      actor: business.name,
      businessId: business.id,
      businessName: business.name,
      summary: 'signed in to the owner portal',
    })
    return NextResponse.json({
      success: true,
      name: business.name,
      slug: business.slug,
      verified: business.verified,
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
        verified: business.verified,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
