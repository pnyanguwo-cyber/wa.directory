import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'
import { adminOperators } from '@/lib/admin-actor'
import { memberLabel } from '@/lib/attribution'

// Per-member contribution: who added which businesses, and what each member
// did to them afterwards. Numbers come from the listing's attribution stamp
// (added_by_phone) plus the admin audit trail, so an agent's own registrations
// and an admin's verifications are both counted against the same number.

interface BusinessRow {
  id: string
  name: string
  added_by_phone: string
  added_by_name: string
  added_via: string
  verified: boolean
  payment_status: string
  created_at: string
}

interface AuditRow {
  actor_phone: string
  action: string
  created_at: string
}

interface MemberRow {
  phone: string
  name: string
  superAdmin: boolean
  businesses: number
  verified: number
  live: number
  verifications: number
  edits: number
  replies: number
  otherActions: number
  totalActions: number
  lastActive: string
}

function daysBetween(days: number): string | null {
  if (!days || days <= 0) return null
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

function dayKey(iso: string): string {
  return iso.slice(0, 10)
}

export async function GET(request: Request) {
  if (!isAdmin()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const requested = Number(url.searchParams.get('days') || '30')
  const days = [0, 7, 30, 90, 365].includes(requested) ? requested : 30
  const since = daysBetween(days)

  const supabase = getSupabase()

  // Attribution columns may not exist yet in an environment that has not run
  // migration 048. Fall back to the old shape rather than failing the page.
  let businesses: BusinessRow[] = []
  let attributionReady = true
  {
    let query = supabase
      .from('businesses')
      .select('id, name, added_by_phone, added_by_name, added_via, verified, payment_status, created_at')
      .order('created_at', { ascending: false })
      .limit(5000)
    if (since) query = query.gte('created_at', since)
    const { data, error } = await query
    if (error) {
      attributionReady = false
      let fallback = supabase
        .from('businesses')
        .select('id, name, verified, payment_status, created_at')
        .order('created_at', { ascending: false })
        .limit(5000)
      if (since) fallback = fallback.gte('created_at', since)
      const { data: oldRows } = await fallback
      businesses = ((oldRows || []) as unknown as Omit<BusinessRow, 'added_by_phone' | 'added_by_name' | 'added_via'>[]).map(row => ({
        ...row,
        added_by_phone: '',
        added_by_name: '',
        added_via: 'self',
      }))
    } else {
      businesses = (data || []) as BusinessRow[]
    }
  }

  let audit: AuditRow[] = []
  {
    let query = supabase
      .from('admin_audit_log')
      .select('actor_phone, action, created_at')
      .order('created_at', { ascending: false })
      .limit(5000)
    if (since) query = query.gte('created_at', since)
    const { data } = await query
    audit = (data || []) as AuditRow[]
  }

  const operators = await adminOperators()
  const members = new Map<string, MemberRow>()

  function member(phone: string, name = ''): MemberRow {
    const key = phone || 'unattributed'
    const existing = members.get(key)
    if (existing) {
      if (!existing.name && name) existing.name = name
      return existing
    }
    const operator = operators.find(o => o.phone === phone)
    const row: MemberRow = {
      phone,
      name: name || operator?.name || (phone ? '' : 'No operator picked'),
      superAdmin: Boolean(operator?.superAdmin),
      businesses: 0,
      verified: 0,
      live: 0,
      verifications: 0,
      edits: 0,
      replies: 0,
      otherActions: 0,
      totalActions: 0,
      lastActive: '',
    }
    members.set(key, row)
    return row
  }

  // Every allowlisted operator appears even before their first registration.
  for (const operator of operators) member(operator.phone, operator.name)

  let selfRegistered = 0
  let unattributed = 0
  const daily = new Map<string, { date: string; businesses: number; self: number }>()

  for (const business of businesses) {
    if (business.added_by_phone) {
      const row = member(business.added_by_phone, business.added_by_name)
      row.businesses += 1
      if (business.verified) row.verified += 1
      if (business.payment_status === 'active') row.live += 1
      if (business.created_at > row.lastActive) row.lastActive = business.created_at
    } else if (business.added_via === 'self') {
      selfRegistered += 1
    } else {
      unattributed += 1
    }

    if (business.created_at) {
      const key = dayKey(business.created_at)
      const bucket = daily.get(key) || { date: key, businesses: 0, self: 0 }
      bucket.businesses += 1
      if (!business.added_by_phone) bucket.self += 1
      daily.set(key, bucket)
    }
  }

  for (const row of audit) {
    if (!row.actor_phone) continue
    const owner = member(row.actor_phone)
    if (row.action === 'verify' || row.action === 'unverify') owner.verifications += 1
    else if (row.action === 'edit') owner.edits += 1
    else if (row.action === 'reply') owner.replies += 1
    else owner.otherActions += 1
    owner.totalActions += 1
    if (row.created_at > owner.lastActive) owner.lastActive = row.created_at
  }

  const list = [...members.values()].map(row => ({
    ...row,
    name: memberLabel(row.phone, row.name),
    unattributed: !row.phone,
  }))

  // Strongest contributors first; empty operators stay visible at the bottom.
  list.sort((a, b) => b.businesses - a.businesses || b.totalActions - a.totalActions || a.name.localeCompare(b.name))

  // Fill missing days so the chart has a continuous x-axis.
  const windowDays = days > 0 ? days : 30
  const series: { date: string; businesses: number; self: number }[] = []
  for (let i = windowDays - 1; i >= 0; i--) {
    const date = dayKey(new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString())
    series.push(daily.get(date) || { date, businesses: 0, self: 0 })
  }

  return NextResponse.json({
    days,
    since,
    attributionReady,
    totals: {
      businesses: businesses.length,
      selfRegistered,
      unattributed,
      members: list.filter(row => row.businesses > 0).length,
      actions: audit.length,
    },
    members: list,
    daily: series,
  })
}
