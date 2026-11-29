'use client'

import { useEffect, useMemo, useState } from 'react'
import { AdminSectionHeader, adminFetch } from './shared'

// Every verification ever performed, newest first: who acted, when, on which
// number, whether the WhatsApp confirmation was accepted by Meta and whether
// the receipt says it arrived. The exact message text and the owner's links are
// kept here, so a message that never landed can still be relayed by hand.
//
// The second section is the admin action log: listing edits and other work that
// is not a verification decision. Same question ("who did what, when"), same
// screen.

interface Links {
  profile: string
  website: string
  key: string
}

interface VerificationRow {
  id: number
  business_id: string | null
  business_name: string
  phone: string
  action: string
  actor: string
  actor_phone: string
  reason: string
  notify_channel: string
  notify_ok: boolean
  notify_to: string
  notify_body: string
  notify_error: string
  delivery_status: string | null
  delivery_error: string | null
  trial_expires_at: string | null
  created_at: string
  links: Links | null
}

interface ActionRow {
  id: number
  actor: string
  actor_phone: string
  channel: string
  action: string
  business_id: string | null
  business_name: string
  detail: string
  created_at: string
  links: Links | null
}

interface Counts {
  total: number
  today: number
  failed: number
  unrecorded: number
  unattributed: number
  actions: number
}

const ACTION_STYLES: Record<string, { label: string; className: string }> = {
  approved: { label: 'Approved', className: 'bg-whatsapp-100 text-whatsapp-800' },
  trial_activated: { label: 'Trial started', className: 'bg-blue-100 text-blue-700' },
  paid_activated: { label: 'Paid & live', className: 'bg-emerald-100 text-emerald-700' },
  unverified: { label: 'Unverified', className: 'bg-amber-100 text-amber-700' },
  rejected: { label: 'Rejected', className: 'bg-red-100 text-red-700' },
}

const ACTION_LABELS: Record<string, string> = {
  note: 'Note',
  edit: 'Listing edited',
  resend: 'Message resent',
  hold: 'Chat held',
  release: 'Chat released',
  reply: 'Replied in chat',
}

function fmtTime(iso: string): string {
  try {
    return `${new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Africa/Harare',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })} CAT`
  } catch {
    return iso
  }
}

function actorLine(actor: string, phone: string): string {
  const who = (phone || '').replace(/\D/g, '')
  if (who) return `+${who}`
  if (actor === 'payment') return 'Payment confirmation'
  if (actor === 'bot') return 'bot (admin number not recorded)'
  if (actor === 'system') return 'system / before logging'
  return 'dashboard (no acting admin picked)'
}

function NotifyChip({ row }: { row: VerificationRow }) {
  if (row.notify_channel === 'unknown') {
    return (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-600">
        Not recorded
      </span>
    )
  }
  if (row.notify_channel === 'none') {
    return (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-600">
        No message
      </span>
    )
  }
  if (row.delivery_status === 'failed' || !row.notify_ok) {
    return (
      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700">
        {row.notify_ok ? 'Not delivered' : 'Send failed'}
      </span>
    )
  }
  if (row.delivery_status === 'relayed') {
    return (
      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
        Relayed ✓
      </span>
    )
  }
  if (row.delivery_status === 'read') {
    return (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
        Read ✓
      </span>
    )
  }
  if (row.delivery_status === 'delivered') {
    return (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
        Delivered ✓
      </span>
    )
  }
  return (
    <span className="rounded-full bg-whatsapp-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-whatsapp-800">
      Accepted by Meta
    </span>
  )
}

/** The message plus the two links, ready to paste into another chat. */
function relayText(row: VerificationRow): string {
  const body = row.notify_body || ''
  const links = row.links
  const tail = links
    ? [`🏢 Profile: ${links.profile}`, `🌐 Website: ${links.website}`].join('\n')
    : ''
  if (!body) return tail
  return tail && !body.includes(links!.website) ? `${body}\n\n${tail}` : body
}

export default function AdminVerifications() {
  const [rows, setRows] = useState<VerificationRow[]>([])
  const [actions, setActions] = useState<ActionRow[]>([])
  const [counts, setCounts] = useState<Counts | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [section, setSection] = useState<'decisions' | 'actions'>('decisions')
  const [filter, setFilter] = useState<'all' | 'delivered' | 'failed' | 'unattributed'>('all')
  const [openId, setOpenId] = useState<number | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [relayingId, setRelayingId] = useState<number | null>(null)

  async function load(search = q) {
    setLoading(true)
    const { ok, data, status } = await adminFetch(
      `/api/admin/verifications${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`
    )
    setLoading(false)
    if (!ok) {
      setError(status === 401 ? 'Session expired — reload and sign in again.' : data?.error || 'Could not load the trail.')
      return
    }
    setError('')
    setRows((data?.entries || []) as VerificationRow[])
    setActions((data?.actions || []) as ActionRow[])
    setCounts((data?.counts || null) as Counts | null)
  }

  useEffect(() => {
    load('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const failed = useMemo(
    () => rows.filter(r => r.delivery_status === 'failed' || (r.notify_channel !== 'none' && r.notify_channel !== 'unknown' && !r.notify_ok)),
    [rows]
  )

  const visible = useMemo(() => {
    if (filter === 'all') return rows
    if (filter === 'delivered') return rows.filter(r => r.delivery_status === 'delivered' || r.delivery_status === 'read')
    if (filter === 'failed') return failed
    return rows.filter(r => !r.actor_phone)
  }, [rows, filter, failed])

  async function markRelayed(row: VerificationRow) {
    setRelayingId(row.id)
    const { ok } = await adminFetch('/api/admin/verifications', {
      method: 'POST',
      body: JSON.stringify({ id: row.id }),
    })
    setRelayingId(null)
    if (ok) {
      setRows(prev =>
        prev.map(r => (r.id === row.id ? { ...r, delivery_status: 'relayed', delivery_error: '' } : r))
      )
    }
  }

  async function copy(row: VerificationRow) {
    try {
      await navigator.clipboard.writeText(relayText(row))
      setCopiedId(row.id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // Clipboard blocked — the text is still on screen to select by hand.
    }
  }

  return (
    <div className="space-y-5">
      <AdminSectionHeader
        title="Verification trail"
        subtitle={`${counts?.total ?? 0} decisions · ${counts?.today ?? 0} in the last 24h · ${
          counts?.failed ?? 0
        } not delivered${counts?.unattributed ? ` · ${counts.unattributed} with no admin named` : ''}`}
      />

      {/* Anything Meta refused or could not deliver is the reason this screen
          exists: it can be relayed by hand from here. */}
      {failed.length > 0 && filter !== 'failed' && (
        <button
          type="button"
          onClick={() => setFilter('failed')}
          className="flex w-full items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-left transition-all hover:bg-red-100"
        >
          <span className="mt-0.5 text-base">⚠️</span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-red-800">
              {failed.length} verification message{failed.length === 1 ? '' : 's'} not delivered
            </span>
            <span className="block text-[11px] text-red-700">
              {failed.slice(0, 2).map(r => r.business_name || r.phone).filter(Boolean).join(', ')}
              {failed.length > 2 ? ` +${failed.length - 2} more` : ''} — open them to copy the message and links, then relay.
            </span>
          </span>
        </button>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form
          onSubmit={e => {
            e.preventDefault()
            load()
          }}
          className="flex flex-1 gap-2"
        >
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by business, phone or admin number…"
            className="input-field flex-1 text-sm py-2.5"
          />
          <button type="submit" className="btn-secondary h-11 px-4 text-xs font-semibold">
            Search
          </button>
        </form>
        <div className="flex gap-1.5">
          {(
            [
              ['decisions', 'Decisions'],
              ['actions', 'Admin actions'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setSection(value)}
              className={`h-11 rounded-2xl px-4 text-xs font-semibold transition-all ${
                section === value
                  ? 'bg-whatsapp-500 text-white shadow-md'
                  : 'border border-gray-200/80 bg-white text-text-secondary hover:bg-surface'
              }`}
            >
              {label}
              {value === 'actions' && counts?.actions ? ` · ${counts.actions}` : ''}
            </button>
          ))}
        </div>
      </div>

      {section === 'decisions' && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All'],
              ['delivered', 'Delivered'],
              ['failed', `Not delivered${failed.length ? ` · ${failed.length}` : ''}`],
              ['unattributed', 'No admin named'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                filter === value
                  ? 'bg-gray-900 text-white'
                  : 'border border-gray-200/80 bg-white text-text-secondary hover:bg-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : section === 'actions' ? (
        actions.length === 0 ? (
          <div className="neo-card p-10 text-center">
            <h2 className="text-base font-bold text-text-primary mb-1">No admin actions recorded</h2>
            <p className="mx-auto max-w-sm text-xs text-text-secondary">
              Listing edits and other portal work appear here with the admin number that made them, from the moment this
              version is live.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {actions.map(row => (
              <div key={row.id} className="neo-card p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                    {ACTION_LABELS[row.action] || row.action}
                  </span>
                  <span className="truncate text-sm font-bold text-text-primary">{row.business_name || 'Listing'}</span>
                </div>
                <p className="mt-1 text-[11px] text-text-secondary">
                  {fmtTime(row.created_at)} · {actorLine(row.actor, row.actor_phone)} · {row.channel || 'portal'}
                </p>
                {row.detail && <p className="mt-2 text-[11px] leading-relaxed text-text-primary">{row.detail}</p>}
                {row.links && (
                  <p className="mt-2 flex flex-wrap gap-3 text-[11.5px] font-semibold">
                    <a href={row.links.profile} target="_blank" rel="noreferrer" className="text-whatsapp-700 hover:underline">
                      Open profile ↗
                    </a>
                    <a href={row.links.website} target="_blank" rel="noreferrer" className="text-whatsapp-700 hover:underline">
                      Open website ↗
                    </a>
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      ) : visible.length === 0 ? (
        <div className="neo-card p-10 text-center">
          <h2 className="text-base font-bold text-text-primary mb-1">
            {filter === 'all' ? 'No verifications recorded' : 'Nothing in this filter'}
          </h2>
          <p className="mx-auto max-w-sm text-xs text-text-secondary">
            Every approval, trial start, payment activation, unverify and rejection appears here. Each row keeps the exact
            message and the owner's links.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map(row => {
            const style = ACTION_STYLES[row.action] || {
              label: row.action,
              className: 'bg-gray-100 text-gray-600',
            }
            const open = openId === row.id
            const notDelivered =
              row.delivery_status === 'failed' ||
              (row.notify_channel !== 'none' && row.notify_channel !== 'unknown' && !row.notify_ok)
            return (
              <div
                key={row.id}
                className={`neo-card p-3.5 sm:p-4 ${notDelivered ? 'border-l-4 border-l-red-400' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : row.id)}
                  className="flex w-full items-center gap-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style.className}`}>
                        {style.label}
                      </span>
                      <span className="truncate text-sm font-bold text-text-primary">
                        {row.business_name || 'Deleted listing'}
                      </span>
                      <NotifyChip row={row} />
                    </div>
                    <p className="mt-1 truncate text-[11px] text-text-secondary">
                      {fmtTime(row.created_at)} · by {actorLine(row.actor, row.actor_phone)} ·{' '}
                      {row.phone ? `+${row.phone.replace(/^\+/, '')}` : 'no number'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-text-secondary">{open ? 'Hide' : 'Details'}</span>
                </button>

                {open && (
                  <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-text-secondary sm:grid-cols-4">
                      <p>
                        <span className="font-semibold text-text-primary">Channel:</span> {row.notify_channel}
                      </p>
                      <p>
                        <span className="font-semibold text-text-primary">By:</span>{' '}
                        {actorLine(row.actor, row.actor_phone)}
                      </p>
                      <p>
                        <span className="font-semibold text-text-primary">Messaged:</span>{' '}
                        {row.notify_to ? `+${row.notify_to.replace(/\D/g, '')}` : '—'}
                      </p>
                      <p>
                        <span className="font-semibold text-text-primary">Trial ends:</span>{' '}
                        {row.trial_expires_at ? fmtTime(row.trial_expires_at) : '—'}
                      </p>
                    </div>
                    {row.reason && <p className="text-[11px] italic text-text-secondary">Note: {row.reason}</p>}
                    {row.notify_error && (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">{row.notify_error}</p>
                    )}
                    {row.delivery_error && row.delivery_error !== row.notify_error && (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                        Delivery: {row.delivery_error}
                      </p>
                    )}
                    {row.links && (
                      <div className="flex flex-wrap gap-3 text-[11px] font-semibold">
                        <a
                          href={row.links.profile}
                          target="_blank"
                          rel="noreferrer"
                          className="text-whatsapp-700 hover:underline"
                        >
                          🏢 {row.links.profile}
                        </a>
                        <a
                          href={row.links.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-whatsapp-700 hover:underline"
                        >
                          🌐 {row.links.website}
                        </a>
                      </div>
                    )}
                    {row.notify_body || row.links ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <p className="text-[11.5px] font-bold uppercase tracking-wide text-text-secondary">
                            Message + links (copy to relay)
                          </p>
                          <span className="flex items-center gap-3">
                            {notDelivered && (
                              <button
                                type="button"
                                onClick={() => markRelayed(row)}
                                disabled={relayingId === row.id}
                                className="text-[10px] font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                              >
                                {relayingId === row.id ? 'Saving…' : 'Mark relayed'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => copy(row)}
                              className="text-[10px] font-semibold text-whatsapp-700 hover:underline"
                            >
                              {copiedId === row.id ? 'Copied ✓' : 'Copy'}
                            </button>
                          </span>
                        </div>
                        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-primary">
                          {relayText(row) || 'No message text stored for this event.'}
                        </pre>
                      </div>
                    ) : (
                      <p className="text-[11px] text-text-secondary">
                        No message text was stored for this event
                        {row.notify_channel === 'unknown' ? ' (it predates the verification trail).' : '.'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
