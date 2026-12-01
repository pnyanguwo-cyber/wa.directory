'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { AdminSectionHeader, adminFetch } from './shared'
import WhatsAppText from '../chat/whatsapp-text'
import { formatHarareDateTime } from '@/lib/date-utils'

// Inbound photos are stored as "wa-media:<id>" so the bytes can be streamed
// back later. Offer the admin both the preview and a real download.
function parseMedia(body: string): { id: string; caption: string } | null {
  const match = /wa-media:([A-Za-z0-9_-]+)\s*([\s\S]*)/.exec(body || '')
  if (!match) return null
  return { id: match[1], caption: match[2].trim() }
}

interface Caller {
  phone: string
  last_at: string
  messages: number
}

interface BotMessageLite {
  dir: string
  kind: string
  body: string
  created_at: string
}

export default function AdminTranscripts() {
  const [callers, setCallers] = useState<Caller[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [openPhone, setOpenPhone] = useState<string | null>(null)
  const [messages, setMessages] = useState<BotMessageLite[]>([])
  const [loadingChat, setLoadingChat] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await adminFetch('/api/admin/transcripts')
    setCallers(data?.callers || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function openChat(phone: string) {
    setOpenPhone(phone)
    setLoadingChat(true)
    const { data } = await adminFetch(`/api/admin/transcripts?phone=${encodeURIComponent(phone)}`)
    setMessages(data?.messages || [])
    setLoadingChat(false)
  }

  const filtered = callers.filter(c => !query || c.phone.includes(query.replace(/\D/g, '')))

  function fmtWhen(iso: string) {
    return formatHarareDateTime(iso)
  }

  return (
    <div className="space-y-4">
      <AdminSectionHeader
        title="Bot Conversations"
        subtitle="Word-for-word transcripts of everyone chatting with the bot (last 14 days)"
      />

      {!openPhone && (
        <>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by phone number…"
            className="w-full h-10 px-4 rounded-2xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400"
          />
          {loading && <p className="text-sm text-text-secondary">Loading callers…</p>}
          {!loading && filtered.length === 0 && <p className="text-sm text-text-secondary">No transcript activity yet.</p>}
          <div className="space-y-2">
            {filtered.map(c => (
              <button key={c.phone} onClick={() => openChat(c.phone)} className="w-full text-left rounded-2xl border border-gray-200/80 bg-white p-3 hover:bg-surface transition-colors flex items-center justify-between">
                <div>
                  <span className="text-sm font-semibold text-text-primary">+{c.phone}</span>
                  <p className="text-xs text-text-secondary">last word {fmtWhen(c.last_at)}</p>
                </div>
                <span className="text-xs font-bold text-whatsapp-700">{c.messages} msg{c.messages === 1 ? '' : 's'} →</span>
              </button>
            ))}
          </div>
        </>
      )}

      {openPhone && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpenPhone(null)} className="btn-secondary h-9 px-3 text-xs font-semibold">← Callers</button>
            <span className="text-sm font-bold text-text-primary">+{openPhone}</span>
          </div>
          {loadingChat && <p className="text-sm text-text-secondary">Loading conversation…</p>}
          <div className="space-y-1.5 max-h-[32rem] overflow-auto">
            {messages.map((m, i) => {
              const media = m.dir === 'in' ? parseMedia(m.body) : null
              const legacyImage =
                !media &&
                m.dir === 'in' &&
                (m.kind === 'image' || m.kind === 'sticker' || m.kind === 'video') &&
                /^https?:\/\/\S+$/.test((m.body || '').trim())
                  ? (m.body || '').trim()
                  : null
              return (
                <div key={i} className={`rounded-xl px-3 py-2 text-xs max-w-[85%] ${m.dir === 'in' ? 'bg-white border border-gray-200' : 'bg-emerald-50 ml-auto'}`}>
                  {media || legacyImage ? (
                    <div className="space-y-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={media ? `/api/admin/media/${media.id}` : legacyImage!}
                        alt={media?.caption || 'Photo sent on WhatsApp'}
                        className="max-h-56 w-auto rounded-lg border border-gray-100 object-contain"
                        loading="lazy"
                      />
                      {media?.caption && <WhatsAppText text={media.caption} />}
                      <a
                        href={media ? `/api/admin/media/${media.id}?download=1` : legacyImage!}
                        download
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2.5 py-1 text-[11px] font-bold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
                      >
                        <Download className="h-3 w-3" />
                        Download photo
                      </a>
                    </div>
                  ) : (
                    <WhatsAppText text={m.body} />
                  )}
                  <p className="text-[11.5px] text-text-secondary mt-1">
                    {m.dir === 'in' ? '← them' : 'bot →'} {m.kind} · {fmtWhen(m.created_at)}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
