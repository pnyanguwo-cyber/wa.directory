import { getBotSetting } from './bot-settings'
import { getPricing, pricingEnabled } from './pricing'
import { PLAN_CONFIG, PERSONAL_PLAN_CONFIG, type PlanType } from '@/types'

export interface PaymentSettings {
  enabled: boolean
  business: Record<PlanType, number>
  personal: Record<PlanType, number>
  bidding: { minBid: number; takeoverMultiplier: number; nationwideTownFee: number }
}

const DEFAULT_BIDDING = { minBid: 0.10, takeoverMultiplier: 2, nationwideTownFee: 0.10 }

/**
 * Payment settings for the bot. Prices and the on/off switch come from the
 * canonical pricing store (`lib/pricing.ts`, edited on Admin → Pricing) so the
 * plan list and the amount actually charged can never disagree. The `bidding`
 * block is the only value that lives here.
 */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  const [pricing, enabled] = await Promise.all([getPricing(), pricingEnabled()])

  let bidding = DEFAULT_BIDDING
  try {
    const raw = await getBotSetting('payment_settings')
    if (raw) {
      const parsed = JSON.parse(raw) as { bidding?: Partial<PaymentSettings['bidding']> }
      bidding = {
        minBid: Number.isFinite(Number(parsed.bidding?.minBid)) ? Number(parsed.bidding?.minBid) : DEFAULT_BIDDING.minBid,
        takeoverMultiplier: Number.isFinite(Number(parsed.bidding?.takeoverMultiplier))
          ? Number(parsed.bidding?.takeoverMultiplier)
          : DEFAULT_BIDDING.takeoverMultiplier,
        nationwideTownFee: Number.isFinite(Number(parsed.bidding?.nationwideTownFee))
          ? Number(parsed.bidding?.nationwideTownFee)
          : DEFAULT_BIDDING.nationwideTownFee,
      }
    }
  } catch {
    // Keep defaults.
  }

  return {
    enabled,
    business: { ...PLAN_CONFIG_TO_PRICES(PLAN_CONFIG), ...pricing.business },
    personal: { ...PLAN_CONFIG_TO_PRICES(PERSONAL_PLAN_CONFIG), ...pricing.personal },
    bidding,
  }
}

function PLAN_CONFIG_TO_PRICES<T extends Record<string, { price: number }>>(config: T): Record<PlanType, number> {
  return {
    '1m': config['1m']?.price ?? 0,
    '6m': config['6m']?.price ?? 0,
    '12m': config['12m']?.price ?? 0,
  }
}

export async function getPlanPrice(plan: PlanType, personal = false): Promise<number> {
  const s = await getPaymentSettings()
  return personal ? s.personal[plan] : s.business[plan]
}
