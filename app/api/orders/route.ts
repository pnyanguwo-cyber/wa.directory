import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { createSupplyOrder, notifySupplierOfOrder, type SupplyOrderLine } from '@/lib/orders'
import { canonicalPhone, digitsOnly } from '@/lib/phone'

export const dynamic = 'force-dynamic'

// A website cart checkout files the same supply_orders row the bot files, so
// the shop's portal and *orders* view see it, and pushes the approved template
// when no conversation is open. Cap the payload and the rows per caller so a
// script cannot run up Meta billable messages.
const MAX_LINES = 25
const MAX_QTY = 999
const RATE_LIMIT = 6
const RATE_WINDOW_MS = 10 * 60 * 1000

const hits = new Map<string, number[]>()

function rateLimited(key: string): boolean {
  const now = Date.now()
  const recent = (hits.get(key) || []).filter(t => now - t < RATE_WINDOW_MS)
  if (recent.length >= RATE_LIMIT) {
    hits.set(key, recent)
    return true
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 500) {
    for (const [k, v] of hits) if (!v.some(t => now - t < RATE_WINDOW_MS)) hits.delete(k)
  }
  return false
}

function cleanLines(raw: unknown): SupplyOrderLine[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LINES) return null
  const lines: SupplyOrderLine[] = []
  for (const item of raw) {
    const row = item as { name?: unknown; qty?: unknown; price?: unknown }
    const name = String(row.name || '').trim().slice(0, 80)
    const qty = Math.floor(Number(row.qty))
    const price = row.price == null || row.price === '' ? null : Number(row.price)
    if (!name || !Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) return null
    if (price != null && (!Number.isFinite(price) || price < 0)) return null
    lines.push({ name, qty, price })
  }
  return lines
}

/** Same rule the site uses for its WhatsApp hand-off: a voice-only shop is
 * reached through its wa.me link instead of its landline. */
function supplierDigits(biz: {
  phone?: string | null
  phone_type?: string | null
  whatsapp_link?: string | null
}): string {
  const link = /wa\.me\/(\d+)/.exec(biz.whatsapp_link || '')?.[1] || ''
  const phone = digitsOnly(biz.phone || '')
  const usable = biz.phone_type === 'voice' ? link : phone || link
  if (!usable) return ''
  return canonicalPhone(usable)
}

export async function POST(request: Request) {
  const ip =
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'Too many orders from this connection — try again shortly.' }, { status: 429 })
  }

  const body = (await request.json().catch(() => null)) as {
    businessId?: string
    lines?: unknown
    note?: string
    buyerPhone?: string
  } | null
  const businessId = String(body?.businessId || '').trim()
  const lines = cleanLines(body?.lines)
  if (!businessId || !lines) {
    return NextResponse.json({ error: 'A shop and at least one item are required.' }, { status: 400 })
  }
  const note = String(body?.note || '').trim().slice(0, 140)
  const buyerPhone = digitsOnly(String(body?.buyerPhone || '')).slice(0, 15)

  const { data: biz } = await getSupabase()
    .from('businesses')
    .select('id, name, city, phone, phone_type, whatsapp_link')
    .eq('id', businessId)
    .maybeSingle()
  if (!biz?.name) {
    return NextResponse.json({ error: 'That shop could not be found.' }, { status: 404 })
  }

  const row = await createSupplyOrder({
    biz_id: biz.id,
    biz_name: biz.name,
    buyer_phone: buyerPhone,
    lines,
    note,
    city: biz.city || '',
    pushed_via: 'web',
  })
  if (!row) {
    return NextResponse.json({ error: 'Could not file the order — try again in a minute.' }, { status: 500 })
  }

  // Notifying is best-effort: the order is filed either way and the buyer is
  // already being handed to the shop's chat.
  const digits = supplierDigits(biz)
  let notified = false
  if (digits) {
    const items = lines.map(l => `${l.qty}x ${l.name}`).join(', ')
    notified = await notifySupplierOfOrder({ supplierPhone: digits, shopName: biz.name, items })
  }

  return NextResponse.json({ ok: true, token: row.token, notified })
}
