import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'
import { getBotSetting } from '@/lib/bot-settings'
import { getHarareStartOfDay } from '@/lib/date-utils'
import {
  COST_BUDGET_KEY,
  parseCostBudget,
  recentMonths,
  WHATSAPP_SERVICE_RATE_USD,
} from '@/lib/cost-report'
import { serviceQuotaBreakdown } from '@/lib/service-quota'

export const dynamic = 'force-dynamic'

interface CountPair {
  total: number
  failed: number
}

async function outboundCount(from: string, to: string): Promise<CountPair> {
  const base = () =>
    getSupabase()
      .from('bot_messages')
      .select('id', { count: 'exact', head: true })
      .eq('dir', 'out')
      .gte('created_at', from)
      .lt('created_at', to)

  const [all, failed] = await Promise.all([base(), base().eq('delivery_status', 'failed')])
  return { total: all.count || 0, failed: failed.count || 0 }
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const budget = parseCostBudget(await getBotSetting(COST_BUDGET_KEY))
    const window = recentMonths(1)[0]
    const dayStart = getHarareStartOfDay()
    const nowIso = new Date().toISOString()

    const [month, today] = await Promise.all([
      outboundCount(window.start, window.end),
      outboundCount(dayStart, nowIso).catch(() => ({ total: 0, failed: 0 })),
    ])

    const used = Math.max(0, month.total - month.failed)
    const quota = serviceQuotaBreakdown(used, month.failed, budget.free_service_messages)
    const perMessage = budget.whatsapp_per_message || WHATSAPP_SERVICE_RATE_USD

    return NextResponse.json({
      month: { key: window.key, label: window.label },
      ...quota,
      sent_total: month.total,
      rate: perMessage,
      cost_estimate: Number((quota.billable * perMessage).toFixed(4)),
      today: { used: Math.max(0, today.total - today.failed), failed: today.failed },
      updated_at: nowIso,
    })
  } catch (err) {
    console.error('[admin/service-messages] read failed:', err)
    return NextResponse.json({ error: 'Could not read the Service message counter' }, { status: 500 })
  }
}
