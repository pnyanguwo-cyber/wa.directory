/**
 * Monthly running-cost model for the two metered providers behind the bot and
 * the site: WhatsApp (Meta charges per delivered message) and Gemini (charged
 * per token, logged in ai_usage_log).
 *
 * WhatsApp is estimated, not billed: bot_messages records what the bot sent but
 * not what Meta classified it as, so every outbound message is priced at the
 * Zimbabwe service/utility rate and the monthly free allowance is deducted.
 * Marketing templates (broadcasts) cost ~5.6x that and are called out in the UI.
 *
 * Rates: Meta's USD rate card effective 1 October 2026, Zimbabwe (+263):
 *   service / utility / authentication  $0.0040 per delivered message
 *   marketing                          $0.0225 per delivered message
 *   1,000 free service messages per business number per month
 */

export const WHATSAPP_SERVICE_RATE_USD = 0.004
export const WHATSAPP_MARKETING_RATE_USD = 0.0225
export const DEFAULT_FREE_SERVICE_MESSAGES = 1000

export const COST_BUDGET_KEY = 'cost_budget'

export interface CostBudget {
  /** Total monthly ceiling across every metered provider. */
  total_usd: number
  /** Targets inside that ceiling, used for the per-provider bars. */
  whatsapp_usd: number
  gemini_usd: number
  whatsapp_per_message: number
  free_service_messages: number
}

export const DEFAULT_COST_BUDGET: CostBudget = {
  total_usd: 250,
  whatsapp_usd: 150,
  gemini_usd: 50,
  whatsapp_per_message: WHATSAPP_SERVICE_RATE_USD,
  free_service_messages: DEFAULT_FREE_SERVICE_MESSAGES,
}

function positive(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/** Stored settings are admin-edited JSON; a bad or missing row falls back to defaults. */
export function parseCostBudget(raw: string | null | undefined): CostBudget {
  if (!raw) return DEFAULT_COST_BUDGET
  try {
    const parsed = JSON.parse(raw) as Partial<CostBudget>
    return {
      total_usd: positive(parsed.total_usd, DEFAULT_COST_BUDGET.total_usd),
      whatsapp_usd: positive(parsed.whatsapp_usd, DEFAULT_COST_BUDGET.whatsapp_usd),
      gemini_usd: positive(parsed.gemini_usd, DEFAULT_COST_BUDGET.gemini_usd),
      whatsapp_per_message: positive(parsed.whatsapp_per_message, DEFAULT_COST_BUDGET.whatsapp_per_message),
      free_service_messages: positive(parsed.free_service_messages, DEFAULT_COST_BUDGET.free_service_messages),
    }
  } catch {
    return DEFAULT_COST_BUDGET
  }
}

/** Harare is UTC+2 all year; months are reported on the Harare calendar. */
export function harareMonthKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Harare',
    year: 'numeric',
    month: '2-digit',
  }).format(date)
}

export interface MonthWindow {
  /** `YYYY-MM`, the key used in URLs and state. */
  key: string
  /** `Dec 2026`, for display. */
  label: string
  start: string
  /** Exclusive upper bound. */
  end: string
}

/**
 * The last `count` Harare months, oldest first, ending with the current one.
 * Boundaries are written with an explicit +02:00 offset so a month starts at
 * midnight in Harare rather than midnight UTC.
 */
export function recentMonths(count: number, now: Date = new Date()): MonthWindow[] {
  const current = harareMonthKey(now)
  const [year, month] = current.split('-').map(Number)
  const months: MonthWindow[] = []

  for (let back = count - 1; back >= 0; back--) {
    const index = month - 1 - back
    const monthYear = year + Math.floor(index / 12)
    const monthNumber = ((index % 12) + 12) % 12 + 1
    const nextIndex = index + 1
    const nextYear = year + Math.floor(nextIndex / 12)
    const nextMonth = ((nextIndex % 12) + 12) % 12 + 1
    const key = `${monthYear}-${String(monthNumber).padStart(2, '0')}`
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(monthYear, monthNumber - 1, 1)))
    months.push({
      key,
      label,
      start: `${key}-01T00:00:00+02:00`,
      end: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00+02:00`,
    })
  }

  return months
}

/** Billable messages are everything past the free monthly allowance. */
export function whatsappBillable(messages: number, budget: CostBudget): number {
  if (!Number.isFinite(messages) || messages <= 0) return 0
  return Math.max(0, messages - budget.free_service_messages)
}

export function whatsappCost(messages: number, budget: CostBudget): number {
  return whatsappBillable(messages, budget) * budget.whatsapp_per_message
}
