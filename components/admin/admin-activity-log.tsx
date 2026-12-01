'use client'

import { useCallback, useEffect, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { AdminSectionHeader, adminFetch } from './shared'
import { formatHarareDateTime } from '@/lib/date-utils'

interface ActivityEvent {
  id: number
  kind: string
  channel: string
  actor: string
  business_id: string | null
  business_name: string
  summary: string
  detail: Record<string, unknown> | null
  created_at: string
}

const GROUPS: { id: string; label: string; kinds: string[] | null }[] = [
  { id: 'all', label: 'All', kinds: null },
  { id: 'signins', label: 'Sign-ins', kinds: ['portal_login', 'portal_signup', 'admin_login', 'failed_login'] },
  { id: 'changes', label: 'Changes', kinds: ['site_change', 'listing_change', 'payment', 'review'] },
  { id: 'errors', label: 'Errors', kinds: ['error', 'failed_login'] },
  { id: 'clicks', label: 'Clicks', kinds: ['click_whatsapp', 'click_call', 'click_website', 'click_my_site', 'click_catalog', 'click_directions', 'click_social', 'share'] },
  { id: 'searches', label: 'Searches', kinds: ['search_web', 'search_whatsapp'] },
  { id: 'chatbot', label: 'Chat bot', kinds: ['bot_message', 'search_whatsapp', 'chat_open'] },
  { id: 'visits', label: 'Visits', kinds: ['site_view', 'profile_view', 'qr_scan', 'chat_open'] },
]

export default function AdminActivityLog() {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [cursor, setCursor] = useState<number | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')

  const load = useCallback(async (reset: boolean) => {
    if (reset) {
      setLoading(true)
      setEvents([])
      setCursor(null)
      setHasMore(true)
    } else {
      setLoadingMore(true)
    }
    const params = new URLSearchParams()
    params.set('limit', '100')
    if (!reset && cursor) params.set('before', String(cursor))
    const { data } = await adminFetch(`/api/admin/activity?${params.toString()}`)
    const incoming: ActivityEvent[] = Array.isArray(data?.events) ? data.events : []
    setEvents(prev => (reset ? incoming : [...prev, ...incoming]))
    if (incoming.length) setCursor(incoming[incoming.length - 1].id)
    setHasMore(incoming.length === 100)
    setLoading(false)
    setLoadingMore(false)
  }, [cursor])

  useEffect(() => {
    load(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activeKinds = GROUPS.find(g => g.id === filter)?.kinds || null
  const filtered = events.filter(event => {
    if (activeKinds && !activeKinds.includes(event.kind)) return false
    if (!query.trim()) return true
    const term = query.trim().toLowerCase()
    return (
      event.summary.toLowerCase().includes(term) ||
      event.kind.toLowerCase().includes(term) ||
      (event.actor || '').toLowerCase().includes(term) ||
      (event.business_name || '').toLowerCase().includes(term) ||
      (event.channel || '').toLowerCase().includes(term)
    )
  })

  return (
    <div className="space-y-4">
      <AdminSectionHeader
        title="Activity log"
        subtitle="Full history of visits, searches, clicks, sign-ins, changes and errors — kept for security and audit."
        action={
          <button
            type="button"
            onClick={() => load(true)}
            className="btn-secondary h-8 px-3 text-[11px] font-semibold"
          >
            <RefreshCw className="mr-1.5 inline h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search summary, actor, business…"
          className="h-9 min-w-[200px] flex-1 rounded-xl border border-gray-200 bg-white px-3 text-[12px] outline-none focus:border-whatsapp-400"
        />
        <div className="flex flex-wrap gap-1">
          {GROUPS.map(group => (
            <button
              key={group.id}
              type="button"
              onClick={() => setFilter(group.id)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                filter === group.id
                  ? 'bg-text-primary text-white'
                  : 'bg-gray-100 text-text-secondary hover:bg-gray-200'
              }`}
            >
              {group.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-text-secondary">Loading activity history…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-text-secondary">No activity matches this filter.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white">
          <table className="min-w-full text-[11.5px]">
            <thead className="bg-surface/70 text-[10px] font-bold uppercase tracking-wide text-text-secondary">
              <tr>
                <th className="px-3 py-2 text-left">When</th>
                <th className="px-3 py-2 text-left">Kind</th>
                <th className="px-3 py-2 text-left">Channel</th>
                <th className="px-3 py-2 text-left">Actor</th>
                <th className="px-3 py-2 text-left">Business</th>
                <th className="px-3 py-2 text-left">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(event => (
                <tr key={event.id} className="align-top hover:bg-surface/40">
                  <td className="whitespace-nowrap px-3 py-2 text-text-secondary">
                    {formatHarareDateTime(event.created_at)}
                  </td>
                  <td className="px-3 py-2 font-semibold text-text-primary">{event.kind}</td>
                  <td className="px-3 py-2 text-text-secondary">{event.channel || '—'}</td>
                  <td className="px-3 py-2 text-text-secondary">{event.actor || '—'}</td>
                  <td className="px-3 py-2 text-text-secondary">{event.business_name || '—'}</td>
                  <td className="px-3 py-2 text-text-primary">
                    {event.summary}
                    {event.detail && Object.keys(event.detail).length > 0 && (
                      <span className="mt-1 block break-words font-mono text-[10px] text-text-secondary">
                        {Object.entries(event.detail)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(' · ')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasMore && !loading && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => load(false)}
            disabled={loadingMore}
            className="btn-secondary h-8 px-4 text-[11px] font-semibold disabled:opacity-60"
          >
            {loadingMore ? 'Loading…' : 'Load older activity'}
          </button>
        </div>
      )}
    </div>
  )
}
