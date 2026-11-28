'use client'

import { useEffect, useMemo, useState } from 'react'
import { AdminSectionHeader, adminFetch } from './shared'

// Kept local so this client component never imports the server-side handover
// module (it pulls in the service-role Supabase client).
const REASON_LABELS: Record<string, string> = {
  misunderstood: 'AI answered the wrong thing',
  owner_question: 'Owner asked about their own listing',
  complaint: 'Complaint',
  human_requested: 'Asked for a person',
  stuck: 'Stuck / repeated question',
  other: 'Handed over',
}

// Conversations the bot could not finish: an owner asking about their own
// listing, the same question three times, a complaint, or someone asking for a
// person. A human replies from Admin → Chats; this screen is the queue and the
// record of what was wrong.

interface Handover {
  id: string
  phone: string
  business_id: string | null
  business_name: string
  reason: string
  note: string
  source: string
  status: 'open' | 'resolved'
  resolution: string
  created_at: string
  resolved_at: string | null
}

interface TranscriptMessage {
  dir: 'in' | 'out'
  kind: string
  body: string
  created_at: string
}

function fmt(iso: string | null): string {
  if (!iso) return '—'
  try {
    return `${new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Africa/Harare',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })} CAT`
  } catch {
    return iso
  }
}

export default function AdminSupport() {
  const [rows, setRows] = useState<Handover[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showResolved, setShowResolved] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [transcripts, setTranscripts] = useState<Record<string, TranscriptMessage[]>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    const { ok, data } = await adminFetch('/api/admin/support')
    setLoading(false)
    if (!ok) {
      setError(data?.error || 'Could not load handovers.')
      return
    }
    setError('')
    setRows((data?.handovers || []) as Handover[])
  }

  useEffect(() => {
    load()
  }, [])

  async function openTranscript(phone: string) {
    if (transcripts[phone]) return
    const { ok, data } = await adminFetch(`/api/admin/transcripts?phone=${encodeURIComponent(phone)}`)
    if (ok) setTranscripts(prev => ({ ...prev, [phone]: (data?.messages || []) as TranscriptMessage[] }))
  }

  function toggle(row: Handover) {
    const next = openId === row.id ? null : row.id
    setOpenId(next)
    if (next) openTranscript(row.phone)
  }

  async function resolve(row: Handover) {
    setBusyId(row.id)
    const { ok, data } = await adminFetch('/api/admin/support', {
      method: 'POST',
      body: JSON.stringify({ id: row.id, resolution: notes[row.id] || '' }),
    })
    setBusyId(null)
    if (!ok) {
      setError(data?.error || 'Could not resolve this handover.')
      return
    }
    setRows(prev =>
      prev.map(r =>
        r.id === row.id
          ? { ...r, status: 'resolved', resolution: notes[row.id] || '', resolved_at: new Date().toISOString() }
          : r
      )
    )
  }

  const visible = useMemo(
    () => (showResolved ? rows : rows.filter(r => r.status === 'open')),
    [rows, showResolved]
  )
  const openCount = rows.filter(r => r.status === 'open').length

  return (
    <div className="space-y-5">
      <AdminSectionHeader
        title="Handovers"
        subtitle={`${openCount} open · conversations the bot could not finish, waiting on a person`}
        action={
          <button
            type="button"
            onClick={() => setShowResolved(v => !v)}
            className="btn-secondary h-10 px-4 text-xs font-semibold"
          >
            {showResolved ? 'Open only' : 'Show resolved'}
          </button>
        }
      />

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="neo-card p-10 text-center">
          <h2 className="text-base font-bold text-text-primary mb-1">
            {showResolved ? 'No handovers yet' : 'Nothing waiting'}
          </h2>
          <p className="mx-auto max-w-sm text-xs text-text-secondary">
            When the bot misreads someone — an owner asking about their own website, a repeated question, a complaint —
            the conversation lands here with its transcript.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map(row => {
            const open = openId === row.id
            const messages = transcripts[row.phone] || []
            return (
              <div key={row.id} className="neo-card p-3.5 sm:p-4">
                <button type="button" onClick={() => toggle(row)} className="flex w-full items-start gap-3 text-left">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          row.status === 'open' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {row.status}
                      </span>
                      <span className="text-sm font-bold text-text-primary">
                        {row.business_name || `+${row.phone}`}
                      </span>
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700">
                        {REASON_LABELS[row.reason] || REASON_LABELS.other}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-text-secondary">
                      +{row.phone} · {fmt(row.created_at)} · from {row.source}
                    </p>
                    {row.note && <p className="mt-1 text-[11px] italic text-text-secondary">{row.note}</p>}
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-text-secondary">
                    {open ? 'Hide' : 'Open'}
                  </span>
                </button>

                {open && (
                  <div className="mt-3 space-y-3 border-t border-gray-100 pt-3">
                    <div className="max-h-72 space-y-1.5 overflow-auto rounded-xl bg-surface p-3">
                      {messages.length === 0 ? (
                        <p className="text-[11px] text-text-secondary">No transcript stored for this number.</p>
                      ) : (
                        messages.map((m, i) => (
                          <p
                            key={`${m.created_at}-${i}`}
                            className={`whitespace-pre-wrap text-[11px] leading-relaxed ${
                              m.dir === 'in' ? 'text-text-primary' : 'text-text-secondary'
                            }`}
                          >
                            <span className="font-bold">{m.dir === 'in' ? '👤' : '🤖'}</span>{' '}
                            {String(m.body || '').slice(0, 400)}
                          </p>
                        ))
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://wa.me/${row.phone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary h-9 px-3 text-[11px] font-semibold"
                      >
                        Message on WhatsApp
                      </a>
                      {row.business_id && (
                        <span className="text-[10px] text-text-secondary">
                          Reply from Admin → Chats so it is logged in the same thread.
                        </span>
                      )}
                    </div>

                    {row.status === 'open' ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          value={notes[row.id] || ''}
                          onChange={e => setNotes(n => ({ ...n, [row.id]: e.target.value }))}
                          placeholder="What was done? (optional)"
                          className="input-field flex-1 text-xs py-2"
                        />
                        <button
                          type="button"
                          onClick={() => resolve(row)}
                          disabled={busyId === row.id}
                          className="btn-primary h-9 px-4 text-xs font-semibold disabled:opacity-50"
                        >
                          {busyId === row.id ? 'Saving…' : 'Mark resolved'}
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-text-secondary">
                        Resolved {fmt(row.resolved_at)}
                        {row.resolution ? ` — ${row.resolution}` : ''}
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
