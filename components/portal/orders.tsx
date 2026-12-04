'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Globe2,
  Inbox,
  Loader2,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react'

type OrderLine = { name: string; qty: number; price: number | null }

type PortalOrder = {
  id: number
  token: string
  lines: OrderLine[]
  note: string
  city: string
  status: string
  pushed_via: string
  clicks: number
  created_at: string
  closed_at: string | null
}

type Counts = { open: number; claimed: number }

type FilterKey = 'all' | 'open' | 'claimed' | 'closed'

const STATUS: Record<string, { label: string; className: string }> = {
  open: { label: 'New', className: 'bg-whatsapp-50 text-whatsapp-800 ring-whatsapp-200' },
  sent: { label: 'Link opened', className: 'bg-sky-50 text-sky-700 ring-sky-200' },
  claimed: { label: 'Accepted', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  closed: { label: 'Closed', className: 'bg-gray-100 text-text-secondary ring-gray-200' },
}

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'New' },
  { key: 'claimed', label: 'Accepted' },
  { key: 'closed', label: 'Closed' },
]

function when(iso: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

function itemSummary(lines: OrderLine[]): string {
  const count = lines.reduce((sum, line) => sum + (Number(line.qty) || 0), 0)
  return `${lines.length} item${lines.length === 1 ? '' : 's'} · ${count} unit${count === 1 ? '' : 's'}`
}

export default function PortalOrders({ businessName }: { businessName: string }) {
  const [orders, setOrders] = useState<PortalOrder[]>([])
  const [counts, setCounts] = useState<Counts>({ open: 0, claimed: 0 })
  const [filter, setFilter] = useState<FilterKey>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/portal/orders')
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error === 'Not logged in' ? 'Your session expired — sign in again.' : data?.error || 'Could not load orders')
        setLoading(false)
        return
      }
      setOrders(Array.isArray(data?.orders) ? data.orders : [])
      setCounts({ open: Number(data?.counts?.open) || 0, claimed: Number(data?.counts?.claimed) || 0 })
    } catch {
      setError('Could not load orders. Check your connection and try again.')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const visible = useMemo(() => {
    if (filter === 'all') return orders
    if (filter === 'open') return orders.filter(order => order.status === 'open')
    if (filter === 'claimed') return orders.filter(order => order.status === 'claimed')
    return orders.filter(order => order.status === 'closed')
  }, [orders, filter])

  const filterCount = (key: FilterKey): number => {
    if (key === 'all') return orders.length
    if (key === 'open') return counts.open
    if (key === 'claimed') return counts.claimed
    return orders.filter(order => order.status === 'closed').length
  }

  return (
    <div className="space-y-3">
      {/* Summary */}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#062f1b] via-[#0a4529] to-[#0d5a34] p-4 text-white shadow-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold leading-tight">Orders</h2>
              <p className="mt-0.5 max-w-xl text-[11.5px] leading-relaxed text-emerald-50/80">
                Every order for {businessName} — from your website cart and from WhatsApp. Seen here even when
                you miss the WhatsApp alert.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { icon: Clock, label: 'New', value: String(counts.open) },
              { icon: CheckCircle2, label: 'Accepted', value: String(counts.claimed) },
              { icon: Inbox, label: 'Recent', value: String(orders.length) },
            ].map(stat => (
              <div key={stat.label} className="rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/15 backdrop-blur-sm">
                <p className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-emerald-100/70">
                  <stat.icon className="h-3 w-3" aria-hidden="true" />
                  {stat.label}
                </p>
                <p className="mt-0.5 text-sm font-extrabold tabular-nums">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map(option => {
          const active = filter === option.key
          const count = filterCount(option.key)
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setFilter(option.key)}
              aria-pressed={active}
              className={`rounded-xl px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                active
                  ? 'bg-whatsapp-500 text-white shadow-sm'
                  : 'border border-gray-200 bg-white text-text-secondary hover:bg-surface'
              }`}
            >
              {option.label}
              <span className={`ml-1.5 tabular-nums ${active ? 'text-white/80' : 'text-gray-400'}`}>{count}</span>
            </button>
          )
        })}
        <button
          type="button"
          onClick={loadOrders}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-text-secondary hover:bg-surface disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3 w-3" aria-hidden="true" />}
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>
      )}

      {loading && !orders.length && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white p-8 text-xs text-text-secondary">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading orders…
        </div>
      )}

      {!loading && !orders.length && !error && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-whatsapp-50 text-whatsapp-700">
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 text-sm font-bold text-text-primary">No orders yet</p>
          <p className="mx-auto mt-1 max-w-md text-[11.5px] leading-relaxed text-text-secondary">
            When a buyer checks out your website cart or orders through WhatsApp, the order appears here with
            its items. You still get the WhatsApp alert too.
          </p>
        </div>
      )}

      {!loading && orders.length > 0 && !visible.length && !error && (
        <p className="rounded-2xl border border-gray-200 bg-white p-5 text-center text-xs text-text-secondary">
          No {FILTERS.find(option => option.key === filter)?.label.toLowerCase()} orders right now.
        </p>
      )}

      <ul className="space-y-2">
        {visible.map(order => {
          const meta = STATUS[order.status] || STATUS.open
          const isWeb = order.pushed_via === 'web'
          return (
            <li key={order.id} className="rounded-2xl border border-gray-200 bg-white p-3.5 shadow-card sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${meta.className}`}>
                  {meta.label}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-gray-50 px-2 py-0.5 text-[10.5px] font-semibold text-text-secondary ring-1 ring-gray-200">
                  {isWeb ? <Globe2 className="h-3 w-3" aria-hidden="true" /> : <MessageCircle className="h-3 w-3" aria-hidden="true" />}
                  {isWeb ? 'Website cart' : 'WhatsApp'}
                </span>
                <span className="text-[11px] text-text-secondary">{when(order.created_at)}</span>
                <span className="ml-auto font-mono text-[10.5px] font-semibold text-gray-400">#{order.token}</span>
              </div>

              <ul className="mt-2.5 space-y-1">
                {(order.lines || []).map((line, index) => (
                  <li key={`${order.id}-${index}`} className="flex items-baseline gap-2 text-[13px] text-text-primary">
                    <span className="min-w-[2.2rem] shrink-0 font-bold tabular-nums text-whatsapp-700">{line.qty}×</span>
                    <span className="font-medium">{line.name}</span>
                  </li>
                ))}
              </ul>

              {order.note && (
                <p className="mt-2 rounded-lg bg-surface px-2.5 py-1.5 text-[11.5px] italic text-text-secondary">
                  “{order.note}”
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-text-secondary">
                <span>{itemSummary(order.lines || [])}</span>
                {order.city && <span>· {order.city}</span>}
                {order.status === 'sent' && order.clicks > 0 && (
                  <span>· alert link opened {order.clicks}×</span>
                )}
                {order.status === 'closed' && order.closed_at && <span>· closed {when(order.closed_at)}</span>}
              </div>
            </li>
          )
        })}
      </ul>

      <p className="rounded-xl border border-gray-200 bg-white/70 px-3 py-2 text-[10.5px] leading-relaxed text-text-secondary">
        Buyer contact details stay private here. Accept an order from the WhatsApp alert and the buyer&apos;s
        number is shared with you in chat.
      </p>
    </div>
  )
}
