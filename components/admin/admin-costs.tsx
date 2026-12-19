'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine, ResponsiveContainer } from 'recharts'
import { adminFetch, AdminSectionHeader } from './shared'
import { ServiceCounter } from './service-counter'
import type { CostBudget } from '@/lib/cost-report'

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

interface CostReport {
  budget: CostBudget
  months: MonthRow[]
  current_month: string
  today: {
    whatsapp_messages: number
    whatsapp_billable: number
    whatsapp_cost: number
    ai_cost: number
    ai_requests: number
    ai_spent_today: number
    ai_daily_limit: number
    ai_allowed: boolean
    ai_quota_until: string
  }
  rates: {
    whatsapp_per_message: number
    whatsapp_marketing: number
    free_service_messages: number
  }
}

function money(value: number): string {
  if (!Number.isFinite(value)) return '$0.00'
  return value > 0 && value < 1 ? `$${value.toFixed(3)}` : `$${value.toFixed(2)}`
}

function KpiCard({ label, value, subLabel, tone = 'text-text-primary' }: { label: string; value: React.ReactNode; subLabel?: string; tone?: string }) {
  return (
    <div className="neo-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">{label}</p>
      <p className={`text-2xl font-extrabold ${tone} mt-1`}>{value}</p>
      {subLabel && <p className="text-[10px] text-text-secondary mt-0.5">{subLabel}</p>}
    </div>
  )
}

function BudgetBar({ label, spent, limit }: { label: string; spent: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0
  const over = limit > 0 && spent > limit
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-semibold text-text-primary">{label}</span>
        <span className={`text-xs font-bold ${over ? 'text-red-600' : 'text-text-secondary'}`}>
          {money(spent)} of {money(limit)}
        </span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-200">
        <div className={`h-full ${over ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-whatsapp-600'}`} style={{ width: `${pct.toFixed(1)}%` }} />
      </div>
    </div>
  )
}

export default function AdminCosts() {
  const router = useRouter()
  const [report, setReport] = useState<CostReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState<CostBudget | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const { ok, status, data } = await adminFetch('/api/admin/costs', { cache: 'no-store' })
    if (!ok) {
      if (status === 401) {
        router.push('/admin-login')
        return
      }
      setError(data?.error || 'Could not load the cost report')
      setLoading(false)
      return
    }
    setReport(data as CostReport)
    setForm((data as CostReport).budget)
    setLoading(false)
  }, [router])

  useEffect(() => {
    load()
  }, [load])

  async function saveBudget() {
    if (!form || saving) return
    setSaving(true)
    setNotice('')
    const { ok, data } = await adminFetch('/api/admin/costs', {
      method: 'POST',
      body: JSON.stringify(form),
    })
    setSaving(false)
    if (!ok) {
      setNotice(data?.error || 'Could not save the budget')
      return
    }
    setNotice('Budget saved')
    load()
  }

  if (loading && !report) {
    return (
      <div className="space-y-6">
        <AdminSectionHeader title="Running costs" subtitle="What WhatsApp and Gemini are costing this month, against the budget." />
        <p className="text-sm text-text-secondary">Loading costs…</p>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="space-y-6">
        <AdminSectionHeader title="Running costs" subtitle="What WhatsApp and Gemini are costing this month, against the budget." />
        <p className="text-sm text-red-600">{error || 'Cost report unavailable'}</p>
      </div>
    )
  }

  const current = report.months.find(month => month.key === report.current_month) || report.months[report.months.length - 1]
  const budget = report.budget
  const spent = current?.total || 0
  const remaining = budget.total_usd - spent

  // Straight-line projection for the current month: enough to see a blow-out
  // early, without pretending the remaining days repeat today exactly.
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const elapsed = Math.max(1, now.getDate())
  const projected = (spent / elapsed) * daysInMonth

  const chartData = report.months.map(month => ({
    label: month.label,
    WhatsApp: Number(month.whatsapp_cost.toFixed(2)),
    Gemini: Number(month.ai_cost.toFixed(2)),
  }))

  const field = (key: keyof CostBudget, label: string, hint?: string, step = '1') => (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">{label}</span>
      <input
        type="number"
        min="0"
        step={step}
        value={form ? form[key] : 0}
        onChange={event =>
          setForm(prev => (prev ? { ...prev, [key]: Number(event.target.value) } : prev))
        }
        className="input-field mt-1 w-full text-sm"
      />
      {hint && <span className="mt-1 block text-[10px] text-text-secondary">{hint}</span>}
    </label>
  )

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Running costs"
        subtitle="WhatsApp and Gemini spend per Harare month, against the budget. WhatsApp is estimated from outbound messages that were not marked failed; Gemini is the logged token cost."
        action={
          <button onClick={() => load()} className="btn-secondary h-9 px-4 text-xs font-semibold" disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        }
      />

      <ServiceCounter variant="card" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="This month"
          value={money(spent)}
          subLabel={`Budget ${money(budget.total_usd)}${remaining >= 0 ? ` · ${money(remaining)} left` : ' · over budget'}`}
          tone={remaining < 0 ? 'text-red-600' : 'text-text-primary'}
        />
        <KpiCard
          label="WhatsApp"
          value={money(current?.whatsapp_cost || 0)}
          subLabel={`${(current?.whatsapp_messages || 0).toLocaleString()} sent · ${(current?.whatsapp_billable || 0).toLocaleString()} billable`}
        />
        <KpiCard
          label="Gemini"
          value={money(current?.ai_cost || 0)}
          subLabel={`${(current?.ai_requests || 0).toLocaleString()} AI calls`}
        />
        <KpiCard
          label="Projected month"
          value={money(projected)}
          subLabel={projected > budget.total_usd ? `Over budget by ${money(projected - budget.total_usd)}` : 'Within budget'}
          tone={projected > budget.total_usd ? 'text-amber-600' : 'text-whatsapp-700'}
        />
      </div>

      <div className="neo-card p-4 space-y-3">
        <BudgetBar label="All providers" spent={spent} limit={budget.total_usd} />
        <BudgetBar label="WhatsApp" spent={current?.whatsapp_cost || 0} limit={budget.whatsapp_usd} />
        <BudgetBar label="Gemini" spent={current?.ai_cost || 0} limit={budget.gemini_usd} />
        <p className="text-[11px] text-text-secondary">
          Rounded to the nearest message at {`$${budget.whatsapp_per_message.toFixed(4)}`} each, after the first{' '}
          {budget.free_service_messages.toLocaleString()} free service messages. Marketing broadcasts cost{' '}
          {`$${report.rates.whatsapp_marketing.toFixed(4)}`} each — never counted here, since bot_messages does not
          record the category Meta billed.
        </p>
      </div>

      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary mb-3">Last {report.months.length} months</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(value: number) => `$${value}`} />
            <Tooltip formatter={value => money(Number(value))} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine y={budget.total_usd} stroke="#dc2626" strokeDasharray="4 4" label={{ value: 'Budget', position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }} />
            <Bar dataKey="WhatsApp" stackId="cost" fill="#16a34a" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Gemini" stackId="cost" fill="#2563eb" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="neo-card p-4 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-text-secondary">
              <th className="py-2 pr-3">Month</th>
              <th className="py-2 pr-3 text-right">WhatsApp sent</th>
              <th className="py-2 pr-3 text-right">Billable</th>
              <th className="py-2 pr-3 text-right">WhatsApp</th>
              <th className="py-2 pr-3 text-right">Gemini</th>
              <th className="py-2 pr-3 text-right">AI calls</th>
              <th className="py-2 pr-3 text-right">Total</th>
              <th className="py-2 text-right">vs budget</th>
            </tr>
          </thead>
          <tbody>
            {report.months.map(month => {
              const over = month.total > budget.total_usd
              return (
                <tr key={month.key} className={`border-t border-gray-100 ${month.key === report.current_month ? 'bg-whatsapp-50/40 font-semibold' : ''}`}>
                  <td className="py-2 pr-3">
                    {month.label}
                    {month.key === report.current_month && <span className="ml-2 text-[9px] uppercase text-whatsapp-700">current</span>}
                  </td>
                  <td className="py-2 pr-3 text-right">{month.whatsapp_messages.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-right">{month.whatsapp_billable.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-right">{money(month.whatsapp_cost)}</td>
                  <td className="py-2 pr-3 text-right">{money(month.ai_cost)}</td>
                  <td className="py-2 pr-3 text-right">{month.ai_requests.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-right">{money(month.total)}</td>
                  <td className={`py-2 text-right ${over ? 'text-red-600' : 'text-text-secondary'}`}>
                    {over ? `+${money(month.total - budget.total_usd)}` : money(budget.total_usd - month.total)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary">Budget</h3>
        <p className="text-[11px] text-text-secondary mt-0.5 mb-3">
          The per-provider numbers are targets inside the total, not separate ceilings.
        </p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {form && field('total_usd', 'Total / month')}
          {form && field('whatsapp_usd', 'WhatsApp target')}
          {form && field('gemini_usd', 'Gemini target')}
          {form && field('whatsapp_per_message', 'Per message (USD)', 'Meta ZW rate', '0.0001')}
          {form && field('free_service_messages', 'Free msgs / month', 'per number', '100')}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button onClick={saveBudget} disabled={saving} className="btn-primary h-9 px-4 text-xs font-semibold">
            {saving ? 'Saving…' : 'Save budget'}
          </button>
          {notice && <span className="text-xs text-text-secondary">{notice}</span>}
        </div>
      </div>

      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary mb-2">Today</h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-secondary">WhatsApp sent</p>
            <p className="text-lg font-bold text-text-primary">{report.today.whatsapp_messages.toLocaleString()}</p>
            <p className="text-[10px] text-text-secondary">
              {report.today.whatsapp_billable.toLocaleString()} billable · {money(report.today.whatsapp_cost)} estimated
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-secondary">Gemini today</p>
            <p className="text-lg font-bold text-text-primary">{money(report.today.ai_spent_today)}</p>
            <p className="text-[10px] text-text-secondary">
              of {money(report.today.ai_daily_limit)} daily cap · {report.today.ai_requests} calls
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-secondary">AI status</p>
            <p className={`text-lg font-bold ${report.today.ai_allowed ? 'text-whatsapp-700' : 'text-red-600'}`}>
              {report.today.ai_allowed ? 'Running' : 'Paused at cap'}
            </p>
            <p className="text-[10px] text-text-secondary">
              {report.today.ai_quota_until ? 'Google quota exhausted' : 'Provider quota healthy'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-text-secondary">Daily cap → month</p>
            <p className="text-lg font-bold text-text-primary">{money(report.today.ai_daily_limit * daysInMonth)}</p>
            <p className="text-[10px] text-text-secondary">if the AI cap were spent every day</p>
          </div>
        </div>
      </div>
    </div>
  )
}
