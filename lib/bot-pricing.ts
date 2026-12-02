import { getBotSetting } from './bot-settings'
import { PLAN_CONFIG, PERSONAL_PLAN_CONFIG, formatUsd, type PlanType } from '@/types'

export interface PaymentSettings {
  enabled: boolean
  business: Record<PlanType, number>
  personal: Record<PlanType, number>
  bidding: { minBid: number; takeoverMultiplier: number; nationwideTownFee: number }
}

const DEFAULT: PaymentSettings = {
  enabled: true,
  business: { '1m': PLAN_CONFIG['1m'].price, '6m': PLAN_CONFIG['6m'].price, '12m': PLAN_CONFIG['12m'].price },
  personal: { '1m': PERSONAL_PLAN_CONFIG['1m'].price, '6m': PERSONAL_PLAN_CONFIG['6m'].price, '12m': PERSONAL_PLAN_CONFIG['12m'].price },
  bidding: { minBid: 0.10, takeoverMultiplier: 2, nationwideTownFee: 0.10 },
}

export async function getPaymentSettings(): Promise<PaymentSettings> {
  try {
    const raw = await getBotSetting('payment_settings')
    if (!raw) return DEFAULT
    const parsed = JSON.parse(raw) as Partial<PaymentSettings>
    return {
      enabled: parsed.enabled !== false,
      business: { ...DEFAULT.business, ...(parsed.business || {}) },
      personal: { ...DEFAULT.personal, ...(parsed.personal || {}) },
      bidding: { ...DEFAULT.bidding, ...(parsed.bidding || {}) },
    }
  } catch {
    return DEFAULT
  }
}

export async function getPlanPrice(plan: PlanType, personal = false): Promise<number> {
  const s = await getPaymentSettings()
  return personal ? s.personal[plan] : s.business[plan]
}
