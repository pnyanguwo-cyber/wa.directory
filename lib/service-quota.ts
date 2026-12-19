/**
 * Monthly free Service-message allowance from Meta (1,000 delivered service
 * messages per business phone number per month since 1 October 2026).
 *
 * `used` is outbound bot messages that were not marked failed by Meta's
 * delivery receipt. Meta only charges delivered messages, so failed sends do
 * not consume the free allowance.
 */

export type ServiceQuotaLevel = 'ok' | 'near' | 'over'

export interface ServiceQuotaBreakdown {
  used: number
  failed: number
  freeLimit: number
  remaining: number
  billable: number
  percent: number
  level: ServiceQuotaLevel
}

/** Warn from 80% of the free allowance; past 100% Meta charges per message. */
export const SERVICE_NEAR_RATIO = 0.8

export function serviceQuotaBreakdown(used: number, failed: number, freeLimit: number): ServiceQuotaBreakdown {
  const safeLimit = Math.max(0, freeLimit)
  const safeUsed = Math.max(0, used)
  const ratio = safeLimit > 0 ? safeUsed / safeLimit : 1
  const level: ServiceQuotaLevel = safeUsed >= safeLimit ? 'over' : ratio >= SERVICE_NEAR_RATIO ? 'near' : 'ok'
  return {
    used: safeUsed,
    failed: Math.max(0, failed),
    freeLimit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
    billable: Math.max(0, safeUsed - safeLimit),
    percent: safeLimit > 0 ? Math.min(100, ratio * 100) : 100,
    level,
  }
}

export function serviceQuotaLabel(quota: ServiceQuotaBreakdown): string {
  if (quota.level === 'over') {
    return quota.billable > 0
      ? `Over free tier · ${quota.billable.toLocaleString()} chargeable`
      : 'Free tier used up'
  }
  if (quota.level === 'near') return `Near limit · ${quota.remaining.toLocaleString()} left`
  return `${quota.remaining.toLocaleString()} free messages left`
}
