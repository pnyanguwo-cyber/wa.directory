import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import {
  getPricing,
  setPricing,
  pricingEnabled,
  setPricingEnabled,
  DEFAULT_PRICING,
  type PricingConfig,
} from '@/lib/pricing'

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied
  const pricing = await getPricing()
  return NextResponse.json({ pricing, defaults: DEFAULT_PRICING, enabled: await pricingEnabled() })
}

export async function PATCH(request: Request) {
  const denied = adminGuard()
  if (denied) return denied
  try {
    const body = await request.json()
    const pricing = body?.pricing as PricingConfig
    if (!pricing) return NextResponse.json({ error: 'pricing required' }, { status: 400 })
    // Activation / deactivation lives beside the amounts: switching charging
    // off keeps the saved prices for later but stops every EcoCash prompt.
    let enabled = await pricingEnabled()
    if (typeof body?.enabled === 'boolean') {
      enabled = body.enabled
      const saved = await setPricingEnabled(enabled)
      if (!saved) return NextResponse.json({ error: 'save failed' }, { status: 500 })
    }

    const ok = await setPricing(pricing)
    if (!ok) return NextResponse.json({ error: 'save failed' }, { status: 500 })
    const savedPricing = await getPricing()
    return NextResponse.json({ ok: true, pricing: savedPricing, enabled })
  } catch {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }
}
