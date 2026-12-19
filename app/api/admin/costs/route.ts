import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'
import { getBotSetting, setBotSetting } from '@/lib/bot-settings'
import { getAiBudgetStatus } from '@/lib/ai-budget'
import { getHarareStartOfDay } from '@/lib/date-utils'
import {
  COST_BUDGET_KEY,
  DEFAULT_COST_BUDGET,
  WHATSAPP_MARKETING_RATE_USD,
  harareMonthKey,
  parseCostBudget,
  recentMonths,
  whatsappBillable,
  whatsappCost,
  type CostBudget,
} from '@/lib/cost-report'

const MONTHS_SHOWN = 6

interface MonthRow {
  key: string
  label: string
  whatsapp_messages: number
  whatsapp_billable: number
  whatsapp_cost: number
  ai_cost: number
  ai_requests: number
  total: number
}

async function whatsappMessagesBetween(from: string, to: string): Promise<number> {
  // Meta bills delivered messages only, so outbound messages that its receipt
  // marked failed are left out of both the volume and the cost estimate. This
  // keeps the Running Costs figures aligned with the Service message counter.
  const base = () =>
    getSupabase()
      .from('bot_messages')
      .select('id', { count: 'exact', head: true })
      .eq('dir', 'out')
      .gte('created_at', from)
      .lt('created_at', to)
  const [all, failed] = await Promise.all([base(), base().eq('delivery_status', 'failed')])
  return Math.max(0, (all.count || 0) - (failed.count || 0))
}

async function aiSpendBetween(from: string, to: string): Promise<{ cost: number; requests: number }> {
  // One aggregate row per month: the summary RPC sums cost in Postgres, so the
  // dashboard never pages through tens of thousands of token rows.
  const { data, error } = await getSupabase().rpc('admin_get_ai_usage_summary', {
    p_from: from,
    p_to: to,
  })
  if (error) throw error
  const row = (data?.[0] || {}) as Record<string, unknown>
  return {
    cost: Number(row.total_estimated_cost_usd || 0),
    requests: Number(row.total_requests || 0),
  }
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const budget = parseCostBudget(await getBotSetting(COST_BUDGET_KEY))
    const windows = recentMonths(MONTHS_SHOWN)
    const currentKey = harareMonthKey()
    const current = windows[windows.length - 1]
    // "Today" is the Harare day, not month-to-date: this panel answers "what
    // has run up the bill since midnight" next to the monthly totals.
    const dayStart = getHarareStartOfDay()
    const nowIso = new Date().toISOString()

    const [months, todayAi, todayWhatsApp, todayBudget] = await Promise.all([
      Promise.all(
        windows.map(async (window): Promise<MonthRow> => {
          const [messages, ai] = await Promise.all([
            whatsappMessagesBetween(window.start, window.end),
            aiSpendBetween(window.start, window.end),
          ])
          const waCost = whatsappCost(messages, budget)
          return {
            key: window.key,
            label: window.label,
            whatsapp_messages: messages,
            whatsapp_billable: whatsappBillable(messages, budget),
            whatsapp_cost: Number(waCost.toFixed(4)),
            ai_cost: Number(ai.cost.toFixed(4)),
            ai_requests: ai.requests,
            total: Number((waCost + ai.cost).toFixed(4)),
          }
        })
      ),
      aiSpendBetween(dayStart, nowIso).catch(() => ({ cost: 0, requests: 0 })),
      whatsappMessagesBetween(dayStart, nowIso),
      getAiBudgetStatus(),
    ])

    // Today's billable tail: the free allowance is consumed across the whole
    // month, so today only costs what it pushed past the allowance — counting
    // the allowance again per day would report almost every day as free.
    const currentRow = months[months.length - 1]
    const billableBeforeToday = Math.max(
      0,
      currentRow.whatsapp_messages - todayWhatsApp - budget.free_service_messages
    )
    const billableToday = Math.max(0, currentRow.whatsapp_billable - billableBeforeToday)

    return NextResponse.json({
      budget,
      months,
      current_month: currentKey,
      today: {
        whatsapp_messages: todayWhatsApp,
        whatsapp_billable: billableToday,
        whatsapp_cost: Number((billableToday * budget.whatsapp_per_message).toFixed(4)),
        ai_cost: Number(todayBudget.spent.toFixed(4)),
        ai_requests: todayAi.requests,
        ai_spent_today: Number(todayBudget.spent.toFixed(4)),
        ai_daily_limit: todayBudget.limit,
        ai_allowed: todayBudget.allowed,
        ai_quota_until: todayBudget.quota_until,
      },
      rates: {
        whatsapp_per_message: budget.whatsapp_per_message,
        whatsapp_marketing: WHATSAPP_MARKETING_RATE_USD,
        free_service_messages: budget.free_service_messages,
      },
    })
  } catch (err) {
    console.error('[admin/costs] read failed:', err)
    return NextResponse.json({ error: 'Could not read the cost report' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  let body: Record<string, unknown> = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const number = (value: unknown, fallback: number) => {
    const n = Number(value)
    return Number.isFinite(n) && n >= 0 ? n : fallback
  }

  const next: CostBudget = {
    total_usd: number(body.total_usd, DEFAULT_COST_BUDGET.total_usd),
    whatsapp_usd: number(body.whatsapp_usd, DEFAULT_COST_BUDGET.whatsapp_usd),
    gemini_usd: number(body.gemini_usd, DEFAULT_COST_BUDGET.gemini_usd),
    whatsapp_per_message: number(body.whatsapp_per_message, DEFAULT_COST_BUDGET.whatsapp_per_message),
    free_service_messages: number(body.free_service_messages, DEFAULT_COST_BUDGET.free_service_messages),
  }

  const ok = await setBotSetting(COST_BUDGET_KEY, JSON.stringify(next))
  if (!ok) return NextResponse.json({ error: 'Could not save the budget' }, { status: 500 })

  return NextResponse.json({ ok: true, budget: next })
}
