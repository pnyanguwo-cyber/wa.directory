'use client'

import { useEffect, useState } from 'react'
import { adminFetch } from './shared'
import { serviceQuotaLabel, type ServiceQuotaLevel } from '@/lib/service-quota'

interface ServiceQuotaResponse {
  month: { key: string; label: string }
  used: number
  failed: number
  freeLimit: number
  remaining: number
  billable: number
  percent: number
  level: ServiceQuotaLevel
  sent_total: number
  rate: number
  cost_estimate: number
  today: { used: number; failed: number }
  updated_at: string
}

const POLL_MS = 60_000

function toneClasses(level: ServiceQuotaLevel) {
  if (level === 'over') {
    return { text: 'text-red-600', bar: 'bg-red-500', border: 'border-red-300', soft: 'bg-red-50 text-red-700' }
  }
  if (level === 'near') {
    return { text: 'text-amber-700', bar: 'bg-amber-500', border: 'border-amber-300', soft: 'bg-amber-50 text-amber-800' }
  }
  return { text: 'text-whatsapp-800', bar: 'bg-whatsapp-500', border: 'border-gray-200', soft: 'bg-whatsapp-50 text-whatsapp-800' }
}

export function ServiceCounter({ variant = 'card', onOpenCosts }: { variant?: 'compact' | 'card'; onOpenCosts?: () => void }) {
  const [data, setData] = useState<ServiceQuotaResponse | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    async function load() {
      const { ok, data: body } = await adminFetch('/api/admin/service-messages', { cache: 'no-store' })
      if (!alive) return
      if (!ok || !body || typeof body.used !== 'number') {
        setError(true)
        return
      }
      setError(false)
      setData(body as ServiceQuotaResponse)
    }
    load()
    const timer = window.setInterval(load, POLL_MS)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      alive = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  if (variant === 'compact') {
    const tone = data ? toneClasses(data.level) : toneClasses('ok')
    const label = data ? serviceQuotaLabel(data) : error ? 'Counter unavailable' : 'Loading…'
    return (
      <button
        type="button"
        onClick={onOpenCosts}
        title="Service messages this month. Meta gives 1,000 free per month; tap to open Running Costs."
        className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors hover:bg-whatsapp-50/60 ${tone.border}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wide text-text-secondary">Service msgs</span>
          <span className={`text-[11px] font-extrabold ${tone.text}`}>
            {data ? `${data.used.toLocaleString()} / ${data.freeLimit.toLocaleString()}` : '— / 1,000'}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
          <div className={`h-full transition-all ${tone.bar}`} style={{ width: `${data ? data.percent.toFixed(1) : 0}%` }} />
        </div>
        <p className={`mt-1 truncate text-[9.5px] font-semibold ${data ? tone.text : 'text-text-secondary'}`}>{label}</p>
      </button>
    )
  }

  return (
    <div className={`neo-card p-4 ${data ? toneClasses(data.level).border : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-text-primary">Service messages · {data?.month.label || 'this month'}</h3>
          <p className="text-[11px] text-text-secondary mt-0.5">
            Meta gives {data ? data.freeLimit.toLocaleString() : '1,000'} free Service messages per month. Failed sends are not counted.
          </p>
        </div>
        {data && (
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${toneClasses(data.level).soft}`}>
            {serviceQuotaLabel(data)}
          </span>
        )}
      </div>

      {!data ? (
        <p className="mt-3 text-xs text-text-secondary">{error ? 'Could not load the Service message count.' : 'Loading Service messages…'}</p>
      ) : (
        <>
          <div className="mt-3 flex items-end justify-between gap-3">
            <p className={`text-2xl font-extrabold ${toneClasses(data.level).text}`}>
              {data.used.toLocaleString()}
              <span className="text-sm font-semibold text-text-secondary"> / {data.freeLimit.toLocaleString()}</span>
            </p>
            <p className="text-[11px] text-text-secondary">
              {data.percent.toFixed(0)}% of free tier
              {data.failed > 0 && ` · ${data.failed.toLocaleString()} failed (not counted)`}
            </p>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
            <div className={`h-full transition-all ${toneClasses(data.level).bar}`} style={{ width: `${data.percent.toFixed(1)}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-text-secondary">
              Today: <strong className="text-text-primary">{data.today.used.toLocaleString()}</strong>
              {data.today.failed > 0 && ` · ${data.today.failed.toLocaleString()} failed`}
            </span>
            <span className="text-text-secondary">
              {data.billable > 0 ? (
                <>
                  Billable: <strong className="text-red-600">{data.billable.toLocaleString()}</strong> · about{' '}
                  <strong className="text-text-primary">${data.cost_estimate.toFixed(2)}</strong> at ${data.rate.toFixed(4)}/message
                </>
              ) : (
                <>No charge yet at ${data.rate.toFixed(4)}/message</>
              )}
            </span>
          </div>
          {data.level === 'over' && (
            <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700">
              The free tier is used up. Meta will stop delivering Service messages unless a payment method is on the Messaging account.
            </p>
          )}
          {data.level === 'near' && (
            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
              {data.remaining.toLocaleString()} free messages left this month. Check Meta Billing Hub before the limit is reached.
            </p>
          )}
        </>
      )}
    </div>
  )
}
