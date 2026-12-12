'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Info,
  Loader2,
  Trash2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  PencilLine,
  Phone,
  RefreshCw,
  Search,
  Send,
  Sprout,
  UserRound,
  Volume2,
  X,
  Zap,
} from 'lucide-react'
import {
  formatDay,
  formatFullDate,
  formatPhone,
  formatTime,
  initials,
  phoneDigits,
  relativeTime,
  type ChatDetail,
  type ChatMessage,
  type ChatThread,
} from '@/lib/chat'
import { isChatMuted, playChatChime, setChatMuted, unlockChatAudio } from '@/lib/chat-notify'
import WhatsAppText from './whatsapp-text'

/* One-tap replies for the questions that come up all day. Inserted, not sent,
 * so the agent can still edit before committing to the customer. */
const QUICK_REPLIES = [
  'Hi! Thanks for reaching out — how can I help?',
  'We are open Monday to Friday, 8am–5pm, and Saturday 8am–1pm.',
  'Could you send your location so I can point you to the nearest option?',
  'Let me check on that and come straight back to you.',
  'Thanks for your patience — all sorted on our side.',
]

function chatMessageKey(message: ChatMessage): string {
  return `${message.id}|${message.at || ''}|${message.direction}`
}

function outsideWindow(iso: string | null | undefined): boolean {
  if (!iso) return false
  const ms = new Date(iso).getTime()
  if (Number.isNaN(ms)) return false
  return Date.now() - ms > 24 * 60 * 60 * 1000
}

/** Countdown chip for an unanswered thread: green with hours to spare, amber
 * inside 6h, red inside 2h, so the inbox can be triaged by urgency. */
function replyWindowBadge(
  iso: string | null | undefined
): { label: string; tone: string } | null {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(ms) || ms <= 0) return null
  const mins = Math.max(1, Math.floor(ms / 60_000))
  const hours = Math.floor(mins / 60)
  const label =
    hours >= 1
      ? `${hours}h${hours < 6 && mins % 60 ? ` ${mins % 60}m` : ''} left`
      : `${mins}m left`
  const tone =
    ms <= 2 * 3600_000
      ? 'bg-red-50 text-red-700 ring-red-200'
      : ms <= 6 * 3600_000
        ? 'bg-amber-50 text-amber-700 ring-amber-200'
        : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  return { label, tone }
}

function isAdminNumber(phone: string, admins: string[]): boolean {
  const digits = phoneDigits(phone)
  return admins.some(item => phoneDigits(item) === digits)
}

/** Only an explicit agent-allowlist entry makes someone an agent. Anyone
 * else talking from a listing's own number is the business owner. */
function isAgentNumber(phone: string, agents: string[]): boolean {
  const digits = phoneDigits(phone)
  return agents.some(item => phoneDigits(item) === digits)
}

function isBusinessNumber(phone: string, businesses: string[]): boolean {
  const digits = phoneDigits(phone)
  return businesses.some(item => phoneDigits(item) === digits)
}

/** The transcript can lag a few seconds behind a send. Keep handoff bubbles on
 * screen until the server copy shows up, instead of letting them blink away
 * and reappear on the next poll. */
function withPendingSends(detail: ChatDetail, pending: ChatMessage[]): ChatDetail {
  if (!pending.length) return detail
  const unmatched = pending.filter(
    sent =>
      !detail.messages.some(
        message =>
          message.direction === 'out' &&
          message.text === sent.text &&
          Math.abs(new Date(message.at || 0).getTime() - new Date(sent.at || 0).getTime()) < 120_000
      )
  )
  if (!unmatched.length) return detail
  return { ...detail, messages: [...detail.messages, ...unmatched] }
}

type Filter = 'all' | 'unread' | 'active' | 'archived'
type Action =
  | 'read'
  | 'resolve'
  | 'reopen'
  | 'archive'
  | 'unarchive'
  | 'block'
  | 'unblock'

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  tone: 'danger' | 'primary'
  run: () => Promise<void>
}

/** The listing behind a chat number, editable without leaving the inbox. */
type ChatProfile = {
  id: string
  name: string
  username: string
  slug: string
  phone: string
  voicePhone: string
  city: string
  area: string
  address: string
  bio: string
  website: string
  verified: boolean
  paymentStatus: string
  links: { profile: string; site: string; portfolio: string }
}

const EMPTY_PROFILE_FORM = {
  name: '',
  businessPhone: '',
  city: '',
  area: '',
  address: '',
  bio: '',
  website: '',
}

export default function ChatWorkspace({
  endpoint,
  branchId,
  canBlock = true,
  canClear = false,
  canResetAi = false,
  onHarvest,
  harvestLabel = 'Harvest This Chat',
  initialPhone,
  emptyTitle = 'No conversations yet',
  emptyBody = 'When a customer talks to the WhatsApp bot, their conversation appears here.',
  subtitle,
  adminNumbers = [],
  businessNumbers = [],
  agentNumbers = [],
  profileTools = false,
  onEditWebsite,
}: {
  endpoint: string
  branchId?: string
  canBlock?: boolean
  canClear?: boolean
  /** Admin only: clear this contact's bot rate limit from their chat. */
  canResetAi?: boolean
  onHarvest?: (phone: string) => void
  harvestLabel?: string
  initialPhone?: string
  emptyTitle?: string
  emptyBody?: string
  subtitle?: string
  adminNumbers?: string[]
  businessNumbers?: string[]
  /** Numbers on the explicit agent allowlist, never inferred from chat activity. */
  agentNumbers?: string[]
  /** Admin only: view and edit the linked listing from the chat. */
  profileTools?: boolean
  /** Admin only: open the website editor for a linked business. */
  onEditWebsite?: (businessId: string) => void
}) {
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [loading, setLoading] = useState(true)
  // State for editable quick replies
  const [quickReplyTexts, setQuickReplyTexts] = useState(QUICK_REPLIES)
  const [editingReplyIndex, setEditingReplyIndex] = useState<number | null>(null)
  const [editingReplyText, setEditingReplyText] = useState('')
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    try { return localStorage.getItem('chat-wallpaper') } catch { return null }
  })
  const [wallpaperOpen, setWallpaperOpen] = useState(false)
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null)

  // Persist wallpaper preference to localStorage
  useEffect(() => {
    try {
      if (wallpaperUrl) localStorage.setItem('chat-wallpaper', wallpaperUrl)
      else localStorage.removeItem('chat-wallpaper')
    } catch {}
  }, [wallpaperUrl])
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null)
  const [detail, setDetail] = useState<ChatDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [visibleCount, setVisibleCount] = useState(80)
  const [busy, setBusy] = useState('')
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const replyRef = useRef<HTMLTextAreaElement | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [toast, setToast] = useState('')
  const [muted, setMuted] = useState(false)
  const [profile, setProfile] = useState<ChatProfile | null>(null)
  const [profileState, setProfileState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [profileError, setProfileError] = useState('')
  const [profileEditing, setProfileEditing] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE_FORM)
  const [profileSearch, setProfileSearch] = useState('')
  const [profileResults, setProfileResults] = useState<
    { id: string; name: string; username: string; phone: string; city: string; verified: boolean }[]
  >([])
  const [profileSearching, setProfileSearching] = useState(false)
  const [preview, setPreview] = useState<{ title: string; url: string } | null>(null)
  const latestMessageAt = detail?.messages[detail.messages.length - 1]?.at || null
  const messageEndRef = useRef<HTMLDivElement | null>(null)
  const messagesRef = useRef<HTMLDivElement | null>(null)
  const seenRef = useRef<Map<string, string>>(new Map())
  const primedRef = useRef(false)
  const pendingOutRef = useRef<ChatMessage[]>([])

  const withBranch = useCallback(
    (url: string) => {
      if (!branchId) return url
      return `${url}${url.includes('?') ? '&' : '?'}branch=${encodeURIComponent(branchId)}`
    },
    [branchId]
  )

  // Chime + toast when an inbound message lands. Runs off the polled inbox, so
  // it fires for other conversations too, not just the one on screen.
  function announceNewChats(next: ChatThread[]) {
    if (!primedRef.current) {
      next.forEach(thread => seenRef.current.set(thread.phone, thread.lastAt || ''))
      primedRef.current = true
      return
    }
    const fresh: ChatThread[] = []
    for (const thread of next) {
      const previous = seenRef.current.get(thread.phone)
      const at = thread.lastAt || ''
      const isNew =
        previous === undefined
          ? thread.unread
          : thread.unread && !!at && previous !== at && Date.parse(at) > Date.parse(previous)
      if (isNew) fresh.push(thread)
      seenRef.current.set(thread.phone, at)
    }
    if (!fresh.length || isChatMuted()) return
    playChatChime()
    const first = fresh[0]
    setToast(
      fresh.length === 1
        ? `New message from ${first.name || formatPhone(first.phone)}`
        : `${fresh.length} new chats need a reply`
    )
  }

  const loadThreads = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true)
      try {
        const res = await fetch(withBranch(endpoint), { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data?.error || 'Could not load conversations')
        const next: ChatThread[] = Array.isArray(data.threads) ? data.threads : []
        setThreads(next)
        announceNewChats(next)
        setError('')
      } catch (err) {
        if (!quiet) setError(err instanceof Error ? err.message : 'Could not load conversations')
      } finally {
        if (!quiet) setLoading(false)
      }
    },
    [endpoint, withBranch]
  )

  const loadDetail = useCallback(
    async (phone: string, quiet = false, before?: string) => {
      if (!quiet) {
        setDetailLoading(true)
        setDetailError('')
      }
      try {
        const cursor = before ? `&before=${encodeURIComponent(before)}` : ''
        const url = withBranch(`${endpoint}?phone=${encodeURIComponent(phone)}${cursor}`)
        const res = await fetch(url, { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data?.error || 'Could not load this conversation')
        const next = data.detail as ChatDetail
        setDetail(prev => {
          let merged: ChatDetail = next
          if (!prev || prev.thread.phone !== next.thread.phone) {
            merged = next
          } else if (before) {
            const seen = new Set(next.messages.map(chatMessageKey))
            const newer = prev.messages.filter(message => !seen.has(chatMessageKey(message)))
            merged = { ...next, messages: [...newer, ...next.messages] }
          } else if (quiet && prev.messages.length > next.messages.length) {
            const newestAt = next.messages[0]?.at || ''
            const older = prev.messages.filter(
              message => (message.at || '') < newestAt && !next.messages.some(item => chatMessageKey(item) === chatMessageKey(message))
            )
            if (older.length) {
              merged = { ...next, messages: [...older, ...next.messages], hasMore: prev.hasMore, nextBefore: prev.nextBefore }
            }
          }
          if (before) return merged
          // The server now has these sends: stop re-attaching them.
          if (pendingOutRef.current.length) {
            pendingOutRef.current = pendingOutRef.current.filter(
              sent =>
                !merged.messages.some(
                  message =>
                    message.direction === 'out' &&
                    message.text === sent.text &&
                    Math.abs(new Date(message.at || 0).getTime() - new Date(sent.at || 0).getTime()) < 120_000
                )
            )
          }
          return withPendingSends(merged, pendingOutRef.current)
        })
        setThreads(prev => prev.map(thread => (thread.phone === phone ? next.thread : thread)))
        return next
      } catch (err) {
        if (!quiet) setDetailError(err instanceof Error ? err.message : 'Could not load this conversation')
        return null
      } finally {
        if (!quiet) setDetailLoading(false)
      }
    },
    [endpoint, withBranch]
  )

  const loadProfile = useCallback(async (phone: string) => {
    setProfileState('loading')
    setProfileError('')
    try {
      const res = await fetch(`/api/admin/chat-profile?phone=${encodeURIComponent(phone)}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not load the linked listing')
      setProfile((data.business as ChatProfile) || null)
      setProfileState('ready')
    } catch (err) {
      setProfile(null)
      setProfileState('error')
      setProfileError(err instanceof Error ? err.message : 'Could not load the linked listing')
    }
  }, [])

  useEffect(() => {
    if (!profileTools || !selectedPhone) {
      setProfile(null)
      setProfileState('idle')
      setProfileEditing(false)
      return
    }
    setProfileEditing(false)
    setProfileSearch('')
    setProfileResults([])
    void loadProfile(selectedPhone)
  }, [selectedPhone, profileTools, loadProfile])

  useEffect(() => {
    loadThreads()
  }, [loadThreads])

  useEffect(() => {
    if (!initialPhone || loading || selectedPhone) return
    if (threads.some(thread => thread.phone === initialPhone)) {
      selectThread(initialPhone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPhone, loading, threads.length])

  useEffect(() => {
    setVisibleCount(80)
  }, [selectedPhone])

  // Muted preference + a first user gesture to unlock the alert sound.
  useEffect(() => {
    setMuted(isChatMuted())
    const unlock = () => unlockChatAudio()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    window.addEventListener('focus', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('focus', unlock)
    }
  }, [])

  // Live inbox: poll even with nothing selected, and refresh the open thread.
  useEffect(() => {
    function tick() {
      if (document.visibilityState !== 'visible') return
      loadThreads(true)
      if (selectedPhone) loadDetail(selectedPhone, true)
    }
    const timer = setInterval(tick, 5_000)
    window.addEventListener('focus', tick)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [selectedPhone, loadThreads, loadDetail])

  // Opening a chat must land on the newest message, so the last thing said is
  // what the agent sees first. The extra frames cover layout that settles after
  // the first paint (fonts, link previews, wrapped bubbles).
  useEffect(() => {
    if (!selectedPhone || !detail) return
    const list = messagesRef.current
    if (!list) return
    const jump = () => {
      list.scrollTop = list.scrollHeight
    }
    jump()
    const first = requestAnimationFrame(() => {
      jump()
      requestAnimationFrame(jump)
    })
    return () => cancelAnimationFrame(first)
  }, [selectedPhone, detail?.thread.phone, latestMessageAt])

  // On phones the open conversation takes over the screen, so the page behind
  // it must not scroll while the transcript does.
  useEffect(() => {
    if (!selectedPhone || typeof window === 'undefined') return
    if (!window.matchMedia('(max-width: 1023px)').matches) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [selectedPhone])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  async function showEarlier() {
    if (!detail || !selectedPhone) return
    const previousTotal = detail.messages.length
    let available = previousTotal
    if (visibleCount + 80 > available && detail.hasMore && detail.nextBefore) {
      const next = await loadDetail(selectedPhone, true, detail.nextBefore)
      if (next && next.messages.length > 0) {
        // Keep the messages already on screen and reveal 80 more above them.
        const mergedTotal = previousTotal + next.messages.length
        setVisibleCount(mergedTotal - Math.max(0, previousTotal - visibleCount) + 80)
        return
      }
      if (next && next.messages.length > 0) available = next.messages.length
    }
    setVisibleCount(count => Math.min(available, count + 80))
  }

  async function selectThread(phone: string) {
    pendingOutRef.current = []
    setSelectedPhone(phone)
    setReply('')
    setMoreOpen(false)
    setQuickOpen(false)
    setDetail(null)
    setDetailsOpen(false)
    await loadDetail(phone)
    // Mark read best-effort; the unread dot clears locally either way.
    setThreads(prev => prev.map(thread => (thread.phone === phone ? { ...thread, unread: false } : thread)))
    fetch(withBranch(endpoint), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, action: 'read', branch_id: branchId }),
    }).catch(() => {})
  }

  async function sendReply() {
    if (!selectedPhone || sending) return
    const message = reply.trim()
    if (!message) return
    const optimisticId = `optimistic-${Date.now()}`
    const optimistic: ChatMessage = {
      id: optimisticId,
      direction: 'out',
      kind: 'text',
      text: message,
      at: new Date().toISOString(),
      pending: true,
    }
    // Show the message as sent immediately, before the server confirms, so the
    // agent sees their handoff leave the screen without waiting for a round trip.
    pendingOutRef.current.push(optimistic)
    setDetail(prev => (prev ? { ...prev, messages: [...prev.messages, optimistic] } : prev))
    setReply('')
    setSending(true)
    try {
      const res = await fetch(withBranch(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: selectedPhone, message }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not send the reply')
      setDetail(prev =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map(m => (m.id === optimisticId ? { ...m, pending: false } : m)),
            }
          : prev
      )
      setToast('Message sent')
      await loadDetail(selectedPhone, true)
      loadThreads(true)
    } catch (err) {
      // Roll back the optimistic bubble so a failed send is not mistaken for sent.
      pendingOutRef.current = pendingOutRef.current.filter(sent => sent.id !== optimisticId)
      setDetail(prev =>
        prev ? { ...prev, messages: prev.messages.filter(m => m.id !== optimisticId) } : prev
      )
      setReply(message)
      setToast(err instanceof Error ? err.message : 'Could not send the reply')
    } finally {
      setSending(false)
    }
  }

  async function act(action: Action, phone = selectedPhone) {
    if (!phone) return
    setBusy(action)
    try {
      const res = await fetch(withBranch(endpoint), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, action, branch_id: branchId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not update the conversation')
      const status =
        action === 'resolve'
          ? 'resolved'
          : action === 'archive'
            ? 'archived'
            : action === 'reopen' || action === 'unarchive'
              ? 'active'
              : null
      const blocked = action === 'block' ? true : action === 'unblock' ? false : null
      setThreads(prev =>
        prev.map(thread =>
          thread.phone === phone
            ? {
                ...thread,
                status: status ?? thread.status,
                blocked: blocked ?? thread.blocked,
                unread: false,
              }
            : thread
        )
      )
      setDetail(prev =>
        prev && prev.thread.phone === phone
          ? {
              ...prev,
              thread: {
                ...prev.thread,
                status: status ?? prev.thread.status,
                blocked: blocked ?? prev.thread.blocked,
                unread: false,
              },
            }
          : prev
      )
      setToast(
        action === 'resolve'
          ? 'Marked as resolved'
          : action === 'archive'
            ? 'Conversation archived'
            : action === 'block'
              ? 'Customer blocked'
              : action === 'unblock'
                ? 'Customer unblocked'
                : action === 'unarchive' || action === 'reopen'
                  ? 'Conversation reopened'
                  : 'Conversation updated'
      )
      setMoreOpen(false)
      loadThreads(true)
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not update the conversation')
    } finally {
      setBusy('')
    }
  }

  async function clearConversation(phone: string) {
    setBusy('clear')
    try {
      const res = await fetch('/api/admin/chat-sessions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not clear the session')
      setThreads(prev => prev.filter(thread => thread.phone !== phone))
      setSelectedPhone(null)
      setDetail(null)
      setMoreOpen(false)
      setToast('Bot session cleared')
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not clear the session')
    } finally {
      setBusy('')
    }
  }

  async function toggleHold(phone: string, held: boolean) {
    setBusy('hold')
    try {
      const res = await fetch('/api/admin/chat-sessions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, action: held ? 'release' : 'hold' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not update the hold')
      setThreads(prev => prev.map(thread => (thread.phone === phone ? { ...thread, held: !held } : thread)))
      await loadDetail(phone)
      setToast(held ? 'Hold released — the bot answers again' : 'On hold — the bot is paused for this contact')
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not update the hold')
    } finally {
      setBusy('')
    }
  }

  async function resetRateLimit(phone: string) {
    setBusy('rate')
    try {
      const res = await fetch('/api/admin/ai-limits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_user', phone }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not reset the rate limit')
      setToast('AI rate limit reset — their next photo or voice note is read again')
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not reset the rate limit')
    } finally {
      setBusy('')
    }
  }

  function askResetRate(phone: string) {
    setConfirm({
      title: 'Reset this contact’s AI rate limit?',
      message:
        'Clears their 30-per-hour photo and voice rate limit, plus the six-hour AI notice cooldown, so their next media message is read again. The shared AI quota lock is a separate, global limit.',
      confirmLabel: 'Reset rate limit',
      tone: 'primary',
      run: async () => {
        await resetRateLimit(phone)
      },
    })
  }

  function askBlock(phone: string) {
    setConfirm({
      title: 'Block this customer?',
      message:
        'The conversation is hidden from active chats and the contact is flagged. No messages are deleted and you can unblock at any time.',
      confirmLabel: 'Block customer',
      tone: 'danger',
      run: async () => {
        await act('block', phone)
      },
    })
  }

  function askClear(phone: string) {
    setConfirm({
      title: 'Clear the bot session?',
      message:
        'This removes the contact’s live bot state (their current step and saved answers) so their next message starts fresh. Transcript history is kept.',
      confirmLabel: 'Clear session',
      tone: 'danger',
      run: async () => {
        await clearConversation(phone)
      },
    })
  }

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return threads.filter(thread => {
      // Archived chats leave the working inbox and live under their own tab.
      if (filter === 'all' && thread.status === 'archived') return false
      if (filter === 'unread' && !thread.unread) return false
      if (filter === 'active' && thread.status !== 'active') return false
      if (filter === 'archived' && thread.status !== 'archived') return false
      if (!term) return true
      return (
        thread.phone.includes(term.replace(/\D/g, '')) ||
        thread.name.toLowerCase().includes(term) ||
        thread.lastText.toLowerCase().includes(term) ||
        (thread.businessName || '').toLowerCase().includes(term)
      )
    })
  }, [threads, filter, query])

  const counts = useMemo(
    () => ({
      all: threads.filter(thread => thread.status !== 'archived').length,
      active: threads.filter(thread => thread.status === 'active').length,
      archived: threads.filter(thread => thread.status === 'archived').length,
      unread: threads.filter(thread => thread.unread).length,
    }),
    [threads]
  )

  const selectedThread = detail?.thread || threads.find(thread => thread.phone === selectedPhone) || null
  const held = selectedThread?.held ?? false
  const visibleMessages = detail ? detail.messages.slice(Math.max(0, detail.messages.length - visibleCount)) : []
  const hasEarlier = detail ? detail.messages.length > visibleCount || detail.hasMore : false

  function openMap(location: string, phone: string) {
    const target = location.trim() || `+${phoneDigits(phone)}`
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`, '_blank', 'noopener,noreferrer')
  }

  function copyPhone(phone: string) {
    navigator.clipboard?.writeText(`+${phoneDigits(phone)}`).then(
      () => setToast('Phone number copied'),
      () => setToast('Could not copy the number')
    )
  }

  function startEditProfile() {
    if (!profile) return
    setProfileForm({
      name: profile.name,
      businessPhone: profile.phone,
      city: profile.city,
      area: profile.area,
      address: profile.address,
      bio: profile.bio,
      website: profile.website,
    })
    setProfileEditing(true)
    setDetailsOpen(true)
  }

  async function saveProfile() {
    if (!profile) return
    setProfileSaving(true)
    try {
      const res = await fetch('/api/admin/chat-profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: selectedThread?.phone || '',
          businessId: profile.id,
          ...profileForm,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Could not save those changes')
      setProfile(data.business as ChatProfile)
      setProfileEditing(false)
      setToast('Business profile updated')
      loadThreads(true)
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not save those changes')
    } finally {
      setProfileSaving(false)
    }
  }

  function openPreview(title: string, url: string) {
    setMoreOpen(false)
    setPreview({ title, url })
  }

  async function searchProfiles(term: string) {
    const q = term.trim()
    if (q.length < 2) {
      setProfileResults([])
      return
    }
    setProfileSearching(true)
    try {
      const res = await fetch(`/api/admin/chat-profile?q=${encodeURIComponent(q)}`, { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      setProfileResults(Array.isArray(data.results) ? data.results : [])
    } catch {
      setProfileResults([])
    } finally {
      setProfileSearching(false)
    }
  }

  async function pickProfile(id: string) {
    try {
      const res = await fetch(`/api/admin/chat-profile?businessId=${encodeURIComponent(id)}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => ({}))
      if (!data.business) return
      setProfile(data.business as ChatProfile)
      setProfileState('ready')
      setProfileResults([])
      setProfileSearch('')
    } catch {
      // leave the search results in place so the admin can try again
    }
  }

  const detailsPanel = selectedThread ? (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-gray-100 px-3.5 py-3.5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">Conversation details</p>
          <div className="mt-1.5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-whatsapp-100 text-xs font-extrabold text-whatsapp-800">
              {initials(selectedThread.phone)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-text-primary">
                {selectedThread.name || formatPhone(selectedThread.phone)}
              </p>
              <p className="truncate text-[11px] text-text-secondary">{formatPhone(selectedThread.phone)}</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusPill status={selectedThread.status} />
            {held && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300">
                ⏸ On hold
              </span>
            )}
            {selectedThread.blocked && (
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">Blocked</span>
            )}
            {selectedThread.foundVia && (
              <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                via {selectedThread.foundVia}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDetailsOpen(false)}
          className="rounded-lg p-1 text-text-secondary hover:bg-surface xl:hidden"
          aria-label="Close details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        <section className="space-y-1.5">
          <InfoRow label="Phone" value={formatPhone(selectedThread.phone)} />
          <InfoRow label="First contact" value={formatFullDate(selectedThread.firstAt)} />
          <InfoRow label="Last message" value={formatFullDate(selectedThread.lastAt)} />
          <InfoRow label="Messages" value={String(selectedThread.messageCount || detail?.messages.length || 0)} />
          <InfoRow label={selectedThread.channel === 'business' ? 'Listing area' : 'Location'} value={selectedThread.location || 'Not shared'} />
          {selectedThread.channel === 'bot' && (
            <InfoRow label="Business" value={selectedThread.businessName || 'No chat opened yet'} />
          )}
        </section>

        {profileTools && (
          <section>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">Business profile</p>
              {profile && !profileEditing && (
                <button
                  type="button"
                  onClick={startEditProfile}
                  className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-whatsapp-700 hover:bg-whatsapp-50"
                >
                  <PencilLine className="h-3 w-3" /> Edit
                </button>
              )}
            </div>

            {profileState === 'loading' && (
              <p className="flex items-center gap-1.5 rounded-lg border border-gray-100 bg-surface/60 px-2 py-2 text-[11px] text-text-secondary">
                <Loader2 className="h-3 w-3 animate-spin" /> Finding the linked listing…
              </p>
            )}
            {profileState === 'error' && <p className="text-[11px] text-red-600">{profileError}</p>}
            {profileState === 'ready' && !profile && (
              <div className="space-y-1.5">
                <p className="rounded-lg border border-gray-100 bg-surface/60 px-2 py-2 text-[11px] leading-relaxed text-text-secondary">
                  No listing uses this number. Search for the owner’s listing to edit it here.
                </p>
                <form
                  onSubmit={event => {
                    event.preventDefault()
                    void searchProfiles(profileSearch)
                  }}
                  className="flex gap-1"
                >
                  <input
                    value={profileSearch}
                    onChange={event => setProfileSearch(event.target.value)}
                    placeholder="Search listings by name…"
                    aria-label="Search listings"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 text-[11px] outline-none focus:border-whatsapp-400 focus:ring-2 focus:ring-whatsapp-500/15"
                  />
                  <button
                    type="submit"
                    disabled={profileSearching || profileSearch.trim().length < 2}
                    className="flex h-8 items-center gap-1 rounded-lg bg-whatsapp-600 px-2 text-[10.5px] font-bold text-white hover:bg-whatsapp-700 disabled:opacity-40"
                  >
                    {profileSearching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Search className="h-3 w-3" />}{' '}
                    Find
                  </button>
                </form>
                {profileResults.length > 0 && (
                  <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                    {profileResults.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void pickProfile(item.id)}
                        className="flex w-full items-center gap-2 border-b border-gray-100 px-2 py-1.5 text-left transition-colors last:border-0 hover:bg-surface"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11.5px] font-bold text-text-primary">{item.name}</span>
                          <span className="block truncate text-[10px] text-text-secondary">
                            {item.username ? `@${item.username} · ` : ''}
                            {item.city || 'No city'}
                          </span>
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-whatsapp-600" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profile && !profileEditing && (
              <div className="space-y-2">
                <div className="rounded-lg border border-gray-100 bg-surface/60 px-2.5 py-2">
                  <p className="truncate text-[12px] font-bold text-text-primary">{profile.name}</p>
                  <p className="truncate text-[10.5px] text-text-secondary">
                    {profile.username ? `@${profile.username} · ` : ''}
                    {profile.city || 'No city'}
                    {profile.verified ? ' · Verified' : ''}
                  </p>
                  {profile.website && (
                    <p className="mt-0.5 truncate text-[10px] font-semibold text-whatsapp-700">{profile.website}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onEditWebsite
                        ? onEditWebsite(profile.id)
                        : setPreview({ title: `${profile.name} — website`, url: profile.links.site })
                    }
                    className="action-button"
                  >
                    <Globe className="h-3.5 w-3.5" /> Edit website
                  </button>
                  <button
                    type="button"
                    onClick={startEditProfile}
                    className="action-button"
                  >
                    <PencilLine className="h-3.5 w-3.5" /> Edit business
                  </button>
                </div>
              </div>
            )}

            {profile && profileEditing && (
              <form
                onSubmit={event => {
                  event.preventDefault()
                  void saveProfile()
                }}
                className="space-y-1.5"
              >
                {(
                  [
                    ['name', 'Business name', 'text'],
                    ['businessPhone', 'WhatsApp number', 'tel'],
                    ['city', 'City / town', 'text'],
                    ['area', 'Suburb / area', 'text'],
                    ['address', 'Address', 'text'],
                    ['website', 'Website (https://…)', 'url'],
                  ] as const
                ).map(([key, label, type]) => (
                  <label key={key} className="block">
                    <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-wide text-gray-400">{label}</span>
                    <input
                      type={type}
                      value={profileForm[key]}
                      onChange={event => setProfileForm(prev => ({ ...prev, [key]: event.target.value }))}
                      className="h-8 w-full rounded-lg border border-gray-200 bg-white px-2 text-[11.5px] outline-none focus:border-whatsapp-400 focus:ring-2 focus:ring-whatsapp-500/15"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="mb-0.5 block text-[9.5px] font-bold uppercase tracking-wide text-gray-400">Description</span>
                  <textarea
                    rows={3}
                    value={profileForm.bio}
                    onChange={event => setProfileForm(prev => ({ ...prev, bio: event.target.value }))}
                    className="w-full resize-y rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-[11.5px] outline-none focus:border-whatsapp-400 focus:ring-2 focus:ring-whatsapp-500/15"
                  />
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-whatsapp-600 text-[11px] font-bold text-white hover:bg-whatsapp-700 disabled:opacity-50"
                  >
                    {profileSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}{' '}
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileEditing(false)}
                    className="h-8 rounded-lg border border-gray-200 px-2.5 text-[11px] font-semibold text-text-secondary hover:bg-surface"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        <section>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">Quick insights</p>
          <div className="grid grid-cols-2 gap-1.5">
            {(detail?.insights || [
              { label: 'Messages', value: String(selectedThread.messageCount) },
              { label: 'Status', value: selectedThread.status },
            ]).slice(0, 6).map(insight => (
              <div key={insight.label} className="rounded-lg border border-gray-100 bg-surface/60 px-2 py-1.5">
                <p className="truncate text-[9.5px] font-semibold uppercase tracking-wide text-gray-400">{insight.label}</p>
                <p className="truncate text-[11.5px] font-bold text-text-primary">{insight.value}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">Management</p>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => act('resolve')} disabled={!!busy} className="action-button">
              <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
            </button>
            <button type="button" onClick={() => act('archive')} disabled={!!busy} className="action-button">
              <Archive className="h-3.5 w-3.5" /> Archive
            </button>
            {canBlock && (
              <button
                type="button"
                onClick={() => askBlock(selectedThread.phone)}
                disabled={!!busy}
                className="action-button text-red-600 hover:bg-red-50"
              >
                <Ban className="h-3.5 w-3.5" /> Block
              </button>
            )}
            <button type="button" onClick={() => openMap(selectedThread.location || '', selectedThread.phone)} className="action-button">
              <MapPin className="h-3.5 w-3.5" /> Map
            </button>
            <button
              type="button"
              onClick={() => toggleHold(selectedThread.phone, held)}
              disabled={!!busy}
              className={`action-button col-span-2 ${
                held ? 'text-amber-800 hover:bg-amber-50' : 'text-text-secondary'
              }`}
            >
              <Clock3 className="h-3.5 w-3.5" /> {held ? 'Release hold' : 'Put on hold'}
            </button>
            {canResetAi && (
              <button
                type="button"
                onClick={() => askResetRate(selectedThread.phone)}
                disabled={!!busy}
                className="action-button col-span-2 text-text-secondary"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset AI rate limit
              </button>
            )}
          </div>
          {onHarvest && (
            <button
              type="button"
              onClick={() => onHarvest(selectedThread.phone)}
              className="mt-1.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-whatsapp-600 text-[11.5px] font-semibold text-white transition-colors hover:bg-whatsapp-700"
            >
              <Sprout className="h-3.5 w-3.5" /> {harvestLabel}
            </button>
          )}
          {selectedThread.status !== 'active' && (
            <button
              type="button"
              onClick={() => act(selectedThread.status === 'archived' ? 'unarchive' : 'reopen')}
              disabled={!!busy}
              className="mt-1.5 h-8 w-full rounded-lg border border-gray-200 text-[11px] font-semibold text-text-secondary hover:bg-surface disabled:opacity-50"
            >
              {selectedThread.status === 'archived' ? 'Move back to active chats' : 'Reopen conversation'}
            </button>
          )}
        </section>
      </div>
    </div>
  ) : (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <UserRound className="h-7 w-7 text-gray-300" />
      <p className="mt-2 text-xs font-semibold text-text-secondary">Select a conversation</p>
      <p className="mt-0.5 text-[11px] text-gray-400">Customer details and quick insights appear here.</p>
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold tracking-tight text-text-primary">Chats</h2>
          <p className="max-w-2xl text-[12.5px] leading-snug text-text-secondary">
            {subtitle || 'Customer conversations attributed to the WhatsApp bot. Private WhatsApp chats stay private.'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="hidden items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-whatsapp-700 shadow-card sm:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse-slow rounded-full bg-whatsapp-500" />
            Live
          </span>
          <button
            type="button"
            onClick={() => {
              const next = !muted
              setMuted(next)
              setChatMuted(next)
              if (!next) {
                unlockChatAudio()
                setToast('Sound alerts on')
              } else {
                setToast('Sound alerts muted')
              }
            }}
            aria-pressed={muted}
            title={muted ? 'New chat alerts are muted' : 'Mute new chat alerts'}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
              muted
                ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
                : 'border-gray-200 bg-white text-text-secondary hover:bg-surface'
            }`}
          >
            {muted ? <BellOff className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Sound off' : 'Alerts'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              unlockChatAudio()
              playChatChime()
              setToast('Alert sound played — if you heard nothing, check the device volume')
            }}
            title="Play the alert sound"
            aria-label="Test alert sound"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-text-secondary transition-colors hover:bg-surface"
          >
            <Volume2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => loadThreads()} className="btn-secondary h-8 px-3 text-[11px] font-semibold">
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11.5px] font-medium text-red-700">
          {error}
        </div>
      )}

      <div
        className={`relative flex flex-1 overflow-hidden bg-white lg:min-h-0 lg:grid lg:grid-cols-[minmax(250px,30fr)_minmax(0,70fr)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(240px,27fr)_minmax(0,50fr)_minmax(244px,23fr)] ${
          selectedPhone
            ?               // A phone has no room for the inbox and the chat side by side: the
              // open conversation fills the screen, with the header at the top
              // and the composer pinned to the bottom. The overlay must sit above
              // the site navbar (z-50) or that ribbon covers the chat header and
              // its Call / Map / More controls.
              'max-lg:fixed max-lg:inset-0 max-lg:z-[60] max-lg:h-[100dvh]'
            : 'max-lg:h-[calc(100dvh-11rem)] max-lg:min-h-[420px] max-lg:rounded-2xl max-lg:border max-lg:border-gray-200/80 max-lg:shadow-[0_10px_36px_-12px_rgba(11,20,26,0.18)] max-lg:ring-1 max-lg:ring-black/[0.02]'
        }`}
      >
        {/* Left: inbox */}
        <aside
          className={`${selectedPhone ? 'hidden lg:flex' : 'flex'} w-full min-h-0 min-w-0 flex-col overflow-hidden border-r border-gray-200/70 bg-[#f8faf9] lg:w-auto`}
          aria-label="Chat inbox"
        >
          <div className="border-b border-gray-200/70 bg-white px-3 py-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[14px] font-extrabold tracking-tight text-text-primary">Inbox</p>
              <span className="rounded-full bg-whatsapp-50 px-2 py-0.5 text-[11px] font-bold text-whatsapp-800">
                {counts.all} chat{counts.all === 1 ? '' : 's'}
              </span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search chats"
                aria-label="Search chats"
                className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-8 pr-2.5 text-[12.5px] outline-none transition-all placeholder:text-gray-400 focus:border-whatsapp-400 focus:ring-2 focus:ring-whatsapp-500/15"
              />
            </div>
            <div className="mt-2 flex items-center gap-1" role="tablist" aria-label="Chat filters">
              {(
                [
                  ['all', 'All Chats', counts.all],
                  ['unread', 'Unread', counts.unread],
                  ['active', 'Active', counts.active],
                  ['archived', 'Archived', counts.archived],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  onClick={() => setFilter(key)}
                  className={`rounded-lg px-2 py-1 text-[11.5px] font-semibold transition-colors ${
                    filter === key
                      ? 'bg-whatsapp-100 text-whatsapp-900 shadow-sm'
                      : 'text-text-secondary hover:bg-whatsapp-50/70'
                  }`}
                >
                  {label}
                  {key === 'unread' && count > 0 ? (
                    <span className="ml-1 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-none text-white tabular-nums">
                      {count > 99 ? '99+' : count}
                    </span>
                  ) : (
                    <span className="ml-1 text-[9.5px] opacity-70">{count}</span>
                  )}
                </button>
              ))}
              {(query || filter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setFilter('all')
                  }}
                  className="ml-auto text-[10px] font-semibold text-whatsapp-700 hover:underline"
                >
                  View all
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="space-y-2 p-2.5">
                {[1, 2, 3, 4, 5].map(index => (
                  <div key={index} className="skeleton h-14 w-full rounded-xl" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-5 text-center">
                <MessageCircle className="h-7 w-7 text-gray-300" />
                <p className="mt-2 text-xs font-semibold text-text-primary">
                  {threads.length ? 'No chats match this filter' : emptyTitle}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-text-secondary">
                  {threads.length ? 'Try a different search or switch back to All Chats.' : emptyBody}
                </p>
              </div>
            ) : (
              filtered.map(thread => {
                const active = selectedPhone === thread.phone
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => selectThread(thread.phone)}
                    aria-current={active ? 'true' : undefined}
                    className={`relative flex w-full items-start gap-2.5 border-b border-gray-200/50 px-3 py-3 text-left transition-colors ${
                      active
                        ? 'bg-white shadow-[inset_3px_0_0_0_#128c7e]'
                        : thread.held
                          ? 'bg-amber-50/70 hover:bg-amber-50'
                          : 'hover:bg-white/80'
                    }`}
                  >
                    <div
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold ${
                        active
                          ? 'bg-gradient-to-br from-whatsapp-500 to-whatsapp-700 text-white shadow-sm'
                          : 'bg-whatsapp-50 text-whatsapp-800 ring-1 ring-whatsapp-200/60'
                      }`}
                    >
                      {initials(thread.phone)}
                      {thread.unread && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full border-2 border-white bg-red-600 px-0.5 text-[9px] font-bold leading-none text-white tabular-nums">
                          {Math.min(99, thread.unreadCount || 1)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className={`truncate text-[13px] ${thread.unread ? 'font-extrabold' : 'font-bold'} text-text-primary`}>
                          {thread.name || formatPhone(thread.phone)}
                        </p>
                        <span className="ml-auto shrink-0 text-[10.5px] font-medium text-gray-400">
                          {relativeTime(thread.lastAt)}
                        </span>
                      </div>
                      <div className={`mt-0.5 line-clamp-1 text-[12px] ${thread.unread ? 'text-text-primary' : 'text-text-secondary'}`}>
                        <WhatsAppText text={thread.lastText} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {(() => {
                          const badge = replyWindowBadge(thread.replyWindowEndsAt)
                          if (badge) {
                            return (
                              <span
                                title="Time left to send a free-form reply before WhatsApp's 24h window closes"
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ${badge.tone}`}
                              >
                                ⏳ {badge.label}
                              </span>
                            )
                          }
                          return outsideWindow(thread.lastAt) ? (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
                              Outside 24h
                            </span>
                          ) : null
                        })()}
                        {isAdminNumber(thread.phone, adminNumbers) && (
                          <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-violet-700 ring-1 ring-violet-200">
                            Admin
                          </span>
                        )}
                        {isAgentNumber(thread.phone, agentNumbers) && (
                          <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sky-700 ring-1 ring-sky-200">
                            Agent
                          </span>
                        )}
                        {!isAdminNumber(thread.phone, adminNumbers) &&
                          !isAgentNumber(thread.phone, agentNumbers) &&
                          isBusinessNumber(thread.phone, businessNumbers) && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
                              Owner
                            </span>
                          )}
                        {thread.status === 'archived' && (
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gray-500">
                            Archived
                          </span>
                        )}
                        {thread.status === 'resolved' && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                            Resolved
                          </span>
                        )}
                        {thread.held && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800 ring-1 ring-amber-300">
                            ⏸ On hold
                          </span>
                        )}
                        {thread.blocked && (
                          <span className="rounded bg-red-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-600">
                            Blocked
                          </span>
                        )}
                        {thread.channel === 'bot' && thread.businessName && (
                          <span className="truncate rounded bg-surface px-1.5 py-0.5 text-[9px] font-semibold text-text-secondary">
                            {thread.businessName}
                          </span>
                        )}
                        {thread.foundVia && thread.channel === 'business' && (
                          <span className="truncate rounded bg-surface px-1.5 py-0.5 text-[9px] font-semibold text-text-secondary">
                            via {thread.foundVia}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
          <div className="border-t border-gray-100 px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
              className="text-[10.5px] font-semibold text-whatsapp-700 hover:underline"
            >
              View All Chats
            </button>
          </div>
        </aside>

        {/* Centre: conversation */}
        <section className={`${selectedPhone ? 'flex' : 'hidden lg:flex'} chat-wallpaper min-w-0 flex-1 min-h-0 flex-col overflow-hidden`} aria-label="Conversation">
          {!selectedThread ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-whatsapp-50 text-whatsapp-600">
                <MessageCircle className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-text-primary">Select a chat to open the conversation</p>
              <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-text-secondary">
                Choose a conversation from the inbox to see the full history, customer details and management actions.
              </p>
            </div>
          ) : (
            <>
              <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-gray-200/70 bg-white/95 px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-sm supports-[backdrop-filter]:bg-white/80">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPhone(null)
                    setDetail(null)
                  }}
                  className="rounded-lg p-1 text-text-secondary hover:bg-surface lg:hidden"
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-whatsapp-500 to-whatsapp-700 text-[11px] font-extrabold text-white shadow-sm">
                  {initials(selectedThread.phone)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-extrabold leading-tight tracking-tight text-text-primary">
                    {selectedThread.name || formatPhone(selectedThread.phone)}
                  </p>
                  <p className="truncate text-[11px] text-text-secondary">
                    {held ? (
                      <span className="font-bold text-amber-700">⏸ On hold — bot paused</span>
                    ) : (
                      <>{selectedThread.channel === 'bot' ? 'WhatsApp bot conversation' : 'Directory bot conversation'}</>
                    )}
                    {selectedThread.foundVia ? ` · found via ${selectedThread.foundVia}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      window.location.href = `tel:+${phoneDigits(selectedThread.phone)}`
                    }}
                    aria-label="Call customer"
                    className="flex h-8 items-center gap-1 rounded-lg border border-gray-200 px-2 text-[11.5px] font-semibold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
                  >
                    <Phone className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Call</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openMap(selectedThread.location || '', selectedThread.phone)}
                    aria-label="View location on map"
                    className="flex h-8 items-center gap-1 rounded-lg border border-gray-200 px-2 text-[11.5px] font-semibold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
                  >
                    <MapPin className="h-3.5 w-3.5" /> <span className="hidden sm:inline">View on Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    aria-label="Open conversation details"
                    className="flex h-8 items-center gap-1 rounded-lg border border-gray-200 px-2 text-[10.5px] font-semibold text-text-primary hover:bg-surface xl:hidden"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                  <input
                    ref={wallpaperInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (file && file.type.startsWith('image/')) {
                        const reader = new FileReader()
                        reader.onload = ev => {
                          setWallpaperUrl(ev.target?.result as string)
                          setToast('Chat wallpaper updated')
                        }
                        reader.readAsDataURL(file)
                      }
                      e.target.value = ''
                    }}
                  />
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setWallpaperOpen(open => !open)}
                      aria-expanded={wallpaperOpen}
                      aria-label="Chat wallpaper"
                      title="Chat wallpaper"
                      className="flex h-8 items-center gap-1 rounded-lg border border-gray-200 px-2 text-[11.5px] font-semibold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Wallpaper</span>
                    </button>
                    {wallpaperOpen && (
                      <>
                        <button
                          type="button"
                          className="fixed inset-0 z-20 cursor-default"
                          onClick={() => setWallpaperOpen(false)}
                          aria-label="Close wallpaper menu"
                        />
                        <div className="absolute right-0 top-9 z-30 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-dropdown">
                          <MenuButton
                            icon={<ImageIcon className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setWallpaperOpen(false)
                              wallpaperInputRef.current?.click()
                            }}
                          >
                            {wallpaperUrl ? 'Change wallpaper' : 'Add wallpaper'}
                          </MenuButton>
                          {wallpaperUrl && (
                            <MenuButton
                              danger
                              icon={<Trash2 className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setWallpaperUrl(null)
                                setWallpaperOpen(false)
                                setToast('Wallpaper removed')
                              }}
                            >
                              Remove wallpaper
                            </MenuButton>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMoreOpen(open => !open)}
                      className="flex h-8 items-center gap-1 rounded-lg border border-gray-200 px-2 text-[11.5px] font-semibold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
                      aria-expanded={moreOpen}
                      aria-label="More conversation actions"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" /> <span className="hidden sm:inline">More</span>
                      <ChevronDown className="h-3 w-3" />
                    </button>
                    {moreOpen && (
                      <>
                        <button
                          type="button"
                          className="fixed inset-0 z-20 cursor-default"
                          onClick={() => setMoreOpen(false)}
                          aria-label="Close menu"
                        />
                        <div className="absolute right-0 top-9 z-30 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-dropdown">
                          {profileTools && profile && (
                            <>
                              <MenuButton
                                icon={<PencilLine className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  setMoreOpen(false)
                                  startEditProfile()
                                }}
                              >
                                Edit business profile
                              </MenuButton>
                              <MenuButton
                                icon={<Globe className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  setMoreOpen(false)
                                  if (onEditWebsite) onEditWebsite(profile.id)
                                  else openPreview(`${profile.name} — website`, profile.links.site)
                                }}
                              >
                                Edit website
                              </MenuButton>
                              <div className="my-1 border-t border-gray-100" />
                            </>
                          )}
                          {onHarvest && (
                            <MenuButton
                              icon={<Sprout className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setMoreOpen(false)
                                onHarvest(selectedThread.phone)
                              }}
                            >
                              {harvestLabel}
                            </MenuButton>
                          )}
                          <MenuButton
                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => act(selectedThread.status === 'resolved' ? 'reopen' : 'resolve')}
                          >
                            {selectedThread.status === 'resolved' ? 'Reopen chat' : 'Mark as Resolved'}
                          </MenuButton>
                          <MenuButton
                            icon={<Archive className="h-3.5 w-3.5" />}
                            onClick={() => act(selectedThread.status === 'archived' ? 'unarchive' : 'archive')}
                          >
                            {selectedThread.status === 'archived' ? 'Unarchive chat' : 'Archive Chat'}
                          </MenuButton>
                          <MenuButton icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copyPhone(selectedThread.phone)}>
                            Copy phone number
                          </MenuButton>
                          <MenuButton
                            icon={<ExternalLink className="h-3.5 w-3.5" />}
                            onClick={() => window.open(`https://wa.me/${phoneDigits(selectedThread.phone)}`, '_blank', 'noopener,noreferrer')}
                          >
                            Open in WhatsApp
                          </MenuButton>
                          {canBlock && (
                            <MenuButton
                              icon={<Ban className="h-3.5 w-3.5" />}
                              danger
                              onClick={() =>
                                selectedThread.blocked ? act('unblock') : askBlock(selectedThread.phone)
                              }
                            >
                              {selectedThread.blocked ? 'Unblock user' : 'Block User'}
                            </MenuButton>
                          )}
                          {canClear && (
                            <MenuButton
                              icon={<Clock3 className="h-3.5 w-3.5" />}
                              onClick={() => toggleHold(selectedThread.phone, held)}
                            >
                              {held ? 'Release session hold' : 'Hold session'}
                            </MenuButton>
                          )}
                          {canClear && (
                            <MenuButton
                              icon={<X className="h-3.5 w-3.5" />}
                              danger
                              onClick={() => askClear(selectedThread.phone)}
                            >
                              Clear bot session
                            </MenuButton>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </header>

              {held && (
                <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 sm:px-4">
                  <Clock3 className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <p className="min-w-0 flex-1 text-[11.5px] font-semibold leading-snug text-amber-900">
                    On hold — the bot is paused for this contact, so only your replies reach them.
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleHold(selectedThread.phone, true)}
                    disabled={busy === 'hold'}
                    className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-50"
                  >
                    {busy === 'hold' ? 'Releasing…' : 'Release'}
                  </button>
                </div>
              )}
              <div ref={messagesRef} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" style={wallpaperUrl ? { backgroundImage: 'url(' + wallpaperUrl + ')', backgroundRepeat: 'repeat', backgroundSize: 'cover' } : undefined}>
                {detailLoading && !detail ? (
                  <div className="space-y-2">
                    {[1, 2, 3, 4].map(index => (
                      <div key={index} className={`skeleton h-10 rounded-2xl ${index % 2 ? 'w-2/3' : 'ml-auto w-1/2'}`} />
                    ))}
                  </div>
                ) : detailError ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11.5px] text-red-700">{detailError}</div>
                ) : visibleMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <MessageCircle className="h-7 w-7 text-gray-300" />
                    <p className="mt-2 text-xs font-semibold text-text-primary">No transcript yet</p>
                    <p className="mt-0.5 text-[11px] text-text-secondary">
                      This chat was attributed, but the bot has not logged any messages for it.
                    </p>
                  </div>
                ) : (
                  <>
                    {hasEarlier && (
                      <div className="flex justify-center pb-1">
                        <button
                          type="button"
                          onClick={showEarlier}
                          className="rounded-full border border-gray-200 bg-white px-3 py-1 text-[10.5px] font-semibold text-text-secondary hover:bg-surface"
                        >
                          {detail!.hasMore ? 'Load earlier messages' : `Load earlier messages (${detail!.messages.length - visibleCount} more)`}
                        </button>
                      </div>
                    )}
                    {visibleMessages.map((message, index) => {
                      const previous = visibleMessages[index - 1]
                      const newDay = !previous || formatDay(previous.at) !== formatDay(message.at)
                      return (
                        <div key={`${message.id}-${index}`}>
                          {newDay && message.at && (
                            <div className="mb-2 mt-2 flex justify-center">
                              <span className="rounded-full bg-white/90 px-3 py-1 text-[10.5px] font-bold uppercase tracking-wide text-gray-500 shadow-sm ring-1 ring-black/[0.03]">
                                {formatDay(message.at)}
                              </span>
                            </div>
                          )}
                          <MessageBubble message={message} setToast={setToast} />
                        </div>
                      )
                    })}
                    <div ref={messageEndRef} />
                  </>
                )}
              </div>

              <div className="border-t border-gray-200/70 bg-white/95 px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-sm sm:px-4">
                {detail?.canReply ? (
                  <form
                    onSubmit={event => {
                      event.preventDefault()
                      void sendReply()
                    }}
                    className="space-y-1"
                  >
                    {quickOpen && (
                      <div className="mb-1.5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-dropdown">
                        <p className="border-b border-gray-100 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-wide text-gray-400">
                          Quick replies
                        </p>
                        {quickReplyTexts.map((text, index) => (
                          editingReplyIndex === index ? (
                            <div key={text} className="flex items-center gap-2 px-3 py-2">
                              <input
                                type="text"
                                value={editingReplyText}
                                onChange={e => setEditingReplyText(e.target.value)}
                                className="flex-1 rounded border border-gray-300 px-2 py-1 text-[12px] outline-none focus:border-whatsapp-400"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newTexts = [...quickReplyTexts]
                                  newTexts[index] = editingReplyText
                                  setQuickReplyTexts(newTexts)
                                  setEditingReplyIndex(null)
                                }}
                                className="rounded bg-whatsapp-500 px-2 py-1 text-[10px] text-white hover:bg-whatsapp-600"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingReplyIndex(null)}
                                className="rounded bg-surface px-2 py-1 text-[10px] text-gray-500 hover:bg-gray-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div key={text} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-surface">
                              <button
                                type="button"
                                onClick={() => {
                                  setReply(text)
                                  setQuickOpen(false)
                                  requestAnimationFrame(() => replyRef.current?.focus())
                                }}
                                className="flex-1 text-left text-[12px] leading-snug text-text-primary"
                              >
                                {text}
                              </button>
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation()
                                  setEditingReplyIndex(index)
                                  setEditingReplyText(text)
                                }}
                                className="rounded p-1 text-[10px] text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                                title="Edit quick reply"
                              >
                                Edit
                              </button>
                            </div>
                          )
                        ))}
                      </div>
                    )}
                    <div className="flex items-end gap-2">
                      <button
                        type="button"
                        onClick={() => setQuickOpen(open => !open)}
                        aria-expanded={quickOpen}
                        aria-label="Insert a quick reply"
                        title="Quick replies"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          quickOpen
                            ? 'border-whatsapp-400 bg-whatsapp-50 text-whatsapp-700'
                            : 'border-gray-200 text-text-secondary hover:bg-surface'
                        }`}
                      >
                        <Zap className="h-4 w-4" />
                      </button>
                      <textarea
                        ref={replyRef}
                        rows={1}
                        value={reply}
                        onChange={event => setReply(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter' && !event.shiftKey) {
                            event.preventDefault()
                            void sendReply()
                          } else if (event.key === 'Enter' && event.shiftKey) {
                            // New line with Shift+Enter
                          }
                        }}
                        maxLength={4000}
                        placeholder={`Reply to ${selectedThread.name || formatPhone(selectedThread.phone)}…`}
                        aria-label="Reply message"
                        className="max-h-32 min-h-10 flex-1 resize-y rounded-2xl border border-gray-200 bg-surface/60 px-3.5 py-2.5 text-[13px] leading-snug outline-none transition-all placeholder:text-gray-400 focus:border-whatsapp-400 focus:bg-white focus:ring-2 focus:ring-whatsapp-500/15"
                      />
                      <button
                        type="submit"
                        disabled={sending || !reply.trim()}
                        aria-label="Send reply"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-whatsapp-500 to-whatsapp-600 text-white shadow-[0_4px_12px_rgba(18,140,126,0.35)] transition-all hover:from-whatsapp-600 hover:to-whatsapp-700 active:scale-95 disabled:opacity-40 disabled:shadow-none"
                      >
                        {sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Send className="h-4 w-4" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-1 text-[10.5px] leading-relaxed text-gray-400">
                      <span className="truncate">
                        {detail?.replyHint || 'Ctrl+Enter sends, Shift+Enter adds a new line.'}
                      </span>
                      <span className={`shrink-0 tabular-nums ${reply.length > 3600 ? 'text-amber-600' : ''}`}>{reply.length}/4000</span>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-text-secondary">
                      {detail?.replyHint || 'Ctrl+Enter sends, Shift+Enter adds a new line. Replies are sent from WhatsApp Business on your phone. This workspace is transcript-only.'}
                    </p>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => window.open(`https://wa.me/${phoneDigits(selectedThread.phone)}`, '_blank', 'noopener,noreferrer')}
                        className="flex h-8 items-center gap-1.5 rounded-lg bg-whatsapp-500 px-2.5 text-[10.5px] font-semibold text-white hover:bg-whatsapp-600"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Reply in WhatsApp
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Right: details */}
        <aside className="hidden min-w-0 border-l border-gray-100 xl:flex" aria-label="Conversation details">
          {detailsPanel}
        </aside>

        {/* Details drawer (tablet/mobile) */}
        {detailsOpen && selectedThread && (
          <div className="absolute inset-0 z-40 xl:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-text-primary/20"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close details"
            />
            <div className="absolute inset-y-0 right-0 w-[86vw] max-w-[330px] bg-white shadow-2xl">{detailsPanel}</div>
          </div>
        )}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white bg-white p-4 shadow-2xl">
            <p className="text-sm font-bold text-text-primary">{confirm.title}</p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-text-secondary">{confirm.message}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setConfirm(null)} className="btn-secondary h-8 px-3 text-[11px] font-semibold">
                Cancel
              </button>
              <button
                onClick={async () => {
                  const action = confirm
                  setConfirm(null)
                  await action.run()
                }}
                className={`h-8 rounded-lg px-3 text-[11px] font-semibold text-white ${
                  confirm.tone === 'danger' ? 'bg-red-500 hover:bg-red-600' : 'bg-whatsapp-600 hover:bg-whatsapp-700'
                }`}
              >
                {confirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[65] flex flex-col bg-black/45 p-2 backdrop-blur-sm sm:p-6">
          <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center gap-2 border-b border-gray-200 px-3 py-2.5">
              <p className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-text-primary">{preview.title}</p>
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-2 text-[10.5px] font-semibold text-text-secondary hover:bg-surface"
              >
                <ExternalLink className="h-3.5 w-3.5" /> New tab
              </a>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close preview"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-text-secondary hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <iframe
              src={preview.url}
              title={preview.title}
              className="min-h-0 w-full flex-1 border-0 bg-white"
            />
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-[12px] font-semibold text-white shadow-dropdown ${
            toast === 'Message sent' ? 'bg-whatsapp-600' : 'bg-text-primary'
          }`}
        >
          {toast === 'Message sent' && <Check className="h-3.5 w-3.5" />}
          {toast}
        </div>
      )}
    </div>
  )
}

function StatusPill({ status }: { status: ChatThread['status'] }) {
  const styles =
    status === 'resolved'
      ? 'bg-emerald-50 text-emerald-700'
      : status === 'archived'
        ? 'bg-gray-100 text-gray-600'
        : 'bg-whatsapp-50 text-whatsapp-800'
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${styles}`}>{status}</span>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-1.5 last:border-0">
      <span className="shrink-0 text-[11.5px] font-medium text-gray-500">{label}</span>
      <span className="min-w-0 break-words text-right text-[12px] font-semibold text-text-primary">{value}</span>
    </div>
  )
}

function MenuButton({
  children,
  icon,
  onClick,
  danger = false,
}: {
  children: React.ReactNode
  icon: React.ReactNode
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[11.5px] font-medium transition-colors ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-text-primary hover:bg-surface'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}

// Inbound photos are stored as "wa-media:<id>" so the bytes can be streamed
// back through the admin media endpoint. Render them inline with a download.
function parseMedia(text: string): { id: string; caption: string } | null {
  const match = /wa-media:([A-Za-z0-9_-]+)\s*([\s\S]*)/.exec(text || '')
  if (!match) return null
  return { id: match[1], caption: match[2].trim() }
}

// Inbound photos can arrive in several stored shapes: the current
// "wa-media:<id>" tail, a media preview that carries a streamed media URL,
// or a bare image URL from older transcripts. Resolve any of them to a
// renderable image plus a download link so the admin can save photos that
// were sent before the download button existed.
function inboundMedia(message: ChatMessage): { src: string; download: string; caption: string } | null {
  if (message.direction !== 'in') return null
  // Voice notes share the "wa-media:" storage shape but are audio, not photos.
  if (['audio', 'voice', 'ptt'].includes(message.kind)) return null
  const parsed = parseMedia(message.text)
  if (parsed) {
    return {
      src: `/api/admin/media/${parsed.id}`,
      download: `/api/admin/media/${parsed.id}?download=1`,
      caption: parsed.caption,
    }
  }
  const preview = message.preview
  if (preview?.kind === 'media' && preview.imageUrl) {
    const idMatch = preview.imageUrl.match(/\/api\/admin\/media\/([A-Za-z0-9_-]+)/)
    if (idMatch) {
      return { src: preview.imageUrl, download: `/api/admin/media/${idMatch[1]}?download=1`, caption: '' }
    }
    if (/^https?:\/\//i.test(preview.imageUrl)) {
      return { src: preview.imageUrl, download: preview.imageUrl, caption: '' }
    }
  }
  const trimmed = (message.text || '').trim()
  if (/^https?:\/\/\S+$/i.test(trimmed) && (message.kind === 'image' || message.kind === 'sticker' || message.kind === 'video')) {
    return { src: trimmed, download: trimmed, caption: '' }
  }
  return null
}

// Inbound voice notes live behind a Meta media id too, so they stream through
// the same admin route and play inline. Older rows carry the id in the body;
// newer ones carry the resolved URL in the preview.
function inboundVoice(
  message: ChatMessage
): { src: string; download: string; transcript?: string } | null {
  if (message.direction !== 'in') return null
  if (!['audio', 'voice', 'ptt'].includes(message.kind)) return null
  const id =
    parseMedia(message.text)?.id ||
    message.preview?.href?.match(/\/api\/admin\/media\/([A-Za-z0-9_-]+)/)?.[1]
  if (!id) return null
  return {
    src: `/api/admin/media/${id}`,
    download: `/api/admin/media/${id}?download=1`,
    transcript: message.preview?.transcript,
  }
}

/** WhatsApp voice notes are Opus-in-Ogg, which some phone browsers refuse to
 * play inline. Offer the player, then a download when it cannot decode. */
function VoiceNote({
  src,
  download,
  transcript,
}: {
  src: string
  download: string
  transcript?: string
}) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="space-y-1.5">
      {failed ? (
        <p className="text-[11.5px] leading-snug text-text-secondary">
          This phone won’t play this recording inline — download it to listen.
        </p>
      ) : (
        <audio
          controls
          preload="metadata"
          src={src}
          onError={() => setFailed(true)}
          className="h-10 w-[min(16rem,62vw)]"
          aria-label="Voice message"
        />
      )}
      {transcript && (
        <p className="rounded-lg bg-black/[0.03] px-2 py-1 text-[11.5px] leading-snug text-text-primary">
          <span className="font-semibold text-text-secondary">Said: </span>
          {transcript}
        </p>
      )}
      <a
        href={download}
        download
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2.5 py-1 text-[11px] font-bold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
      >
        <Download className="h-3 w-3" />
        Download voice note
      </a>
    </div>
  )
}

function MessageBubble({ message, setToast }: { message: ChatMessage; setToast: (msg: string) => void }) {
  if (message.direction === 'system') {
    return (
      <div className="flex justify-center py-1">
        <span className="max-w-[85%] rounded-full bg-white/90 px-3 py-1 text-center text-[11px] font-medium leading-snug text-text-secondary shadow-sm ring-1 ring-black/[0.03]">
          {message.text}
        </span>
      </div>
    )
  }

  const outgoing = message.direction === 'out'
  return (
    <div className={`flex ${outgoing ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.5] shadow-[0_1px_1px_rgba(11,20,26,0.10)] sm:max-w-[72%] ${
          outgoing
            ? 'rounded-br-md bg-[#d9fdd3] text-[#111b21] ring-1 ring-[#bfe9b4]'
            : 'rounded-bl-md bg-white text-[#111b21] ring-1 ring-black/[0.045]'
        }`}
      >
        {(() => {
          const voice = !outgoing ? inboundVoice(message) : null
          return voice ? (
            <VoiceNote src={voice.src} download={voice.download} transcript={voice.transcript} />
          ) : null
        })()}
        {message.preview && !inboundVoice(message) && <MessagePreview preview={message.preview} />}
        {(() => {
          const media = !outgoing ? inboundMedia(message) : null
          if (media) {
            return (
              <div className="space-y-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={media.src}
                  alt={media.caption || 'Photo sent on WhatsApp'}
                  className="max-h-56 w-auto rounded-lg border border-gray-100 object-contain"
                  loading="lazy"
                />
                {media.caption && <WhatsAppText text={media.caption} />}
                <a
                  href={media.download}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2.5 py-1 text-[11px] font-bold text-text-primary transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
                >
                  <Download className="h-3 w-3" />
                  Download photo
                </a>
              </div>
            )
          }
          return message.text && message.text !== message.preview?.title ? (
            <WhatsAppText text={message.text} />
          ) : null
        })()}
        <div
          className={`mt-1.5 flex items-center justify-end gap-1 text-[10.5px] tabular-nums ${
            outgoing ? 'text-[#5b7f63]' : 'text-gray-400'
          }`}
        >
          {message.at && <span>{formatTime(message.at)}</span>}
          {message.text && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation()
                navigator.clipboard?.writeText(message.text || '')
                  .then(() => setToast('Message copied'))
                  .catch(() => setToast('Could not copy message'))
              }}
              className="flex items-center gap-0.5 rounded px-1 py-0.5 text-gray-500 opacity-100 transition-colors hover:bg-gray-200/50 hover:text-gray-700"
              title="Copy message"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {outgoing && (message.pending ? (
            <Clock3 className="h-3 w-3 animate-pulse" aria-label="Sending" />
          ) : message.delivery === 'read' ? (
            <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb]" aria-label="Read" />
          ) : message.delivery === 'delivered' ? (
            <CheckCheck className="h-3.5 w-3.5" aria-label="Delivered" />
          ) : message.delivery === 'failed' ? (
            <AlertCircle className="h-3.5 w-3.5 text-red-500" aria-label="Not delivered" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-label="Sent" />
          ))}
        </div>
      </div>
    </div>
  )
}

function MessagePreview({ preview }: { preview: NonNullable<ChatMessage['preview']> }) {
  if (preview.kind === 'buttons' && preview.buttons?.length) {
    return (
      <div className="mb-1.5 flex flex-wrap gap-1.5">
        {preview.buttons.map((label, index) => (
          <span
            key={`${label}-${index}`}
            className="rounded-full border border-whatsapp-200 bg-whatsapp-50 px-2.5 py-1 text-[10px] font-semibold text-whatsapp-800"
          >
            {label}
          </span>
        ))}
      </div>
    )
  }
  if (preview.kind === 'rows' && preview.rows?.length) {
    return (
      <div className="mb-1.5 overflow-hidden rounded-lg border border-gray-200 bg-white">
        {preview.rows.map((row, index) => (
          <p
            key={`${row}-${index}`}
            className={`px-2.5 py-1.5 text-[10.5px] font-medium text-text-primary ${index ? 'border-t border-gray-100' : ''}`}
          >
            {row}
          </p>
        ))}
      </div>
    )
  }
  if (preview.kind === 'link' && preview.href) {
    return (
      <a
        href={preview.href}
        target="_blank"
        rel="noreferrer"
        className="mb-1.5 flex items-center justify-center gap-1.5 rounded-lg border border-whatsapp-200 bg-white px-2.5 py-1.5 text-[10.5px] font-bold text-whatsapp-700 transition-colors hover:bg-whatsapp-50"
      >
        <ExternalLink className="h-3 w-3" />
        {preview.title || preview.href}
      </a>
    )
  }
  if (preview.kind === 'business') {
    return (
      <a
        href={preview.href || undefined}
        target={preview.href ? '_blank' : undefined}
        rel="noreferrer"
        className="mb-1.5 flex items-center gap-2 rounded-lg border border-whatsapp-200 bg-white p-2 transition-colors hover:border-whatsapp-300"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-whatsapp-100 text-[10px] font-extrabold text-whatsapp-800">
          {preview.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.imageUrl} alt="" className="h-8 w-8 rounded-lg object-cover" />
          ) : (
            (preview.title || 'B').slice(0, 1).toUpperCase()
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11.5px] font-bold text-text-primary">{preview.title}</span>
          {preview.subtitle && <span className="block truncate text-[10px] text-text-secondary">{preview.subtitle}</span>}
        </span>
        <ExternalLink className="h-3 w-3 shrink-0 text-whatsapp-600" />
      </a>
    )
  }
  if (preview.kind === 'search') {
    return (
      <div className="mb-1.5 rounded-lg border border-gray-200 bg-white p-2">
        <p className="text-[10.5px] font-bold text-text-primary">{preview.title}</p>
        {preview.subtitle && <p className="text-[9.5px] text-text-secondary">{preview.subtitle}</p>}
        <div className="mt-1 space-y-1">
          {(preview.items || []).map((item, index) => (
            <a
              key={`${item.title}-${index}`}
              href={item.href}
              target={item.href ? '_blank' : undefined}
              rel="noreferrer"
              className="block rounded-md bg-surface/70 px-1.5 py-1 hover:bg-whatsapp-50"
            >
              <span className="block truncate text-[10.5px] font-semibold text-text-primary">{item.title}</span>
              {item.subtitle && <span className="block truncate text-[9px] text-text-secondary">{item.subtitle}</span>}
            </a>
          ))}
        </div>
      </div>
    )
  }
  if (preview.kind === 'location') {
    const href =
      preview.lat != null && preview.lng != null
        ? `https://www.google.com/maps/search/?api=1&query=${preview.lat},${preview.lng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(preview.title || '')}`
    return (
      <a href={href} target="_blank" rel="noreferrer" className="mb-1.5 flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-2">
        <MapPin className="h-4 w-4 shrink-0 text-whatsapp-600" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[10.5px] font-bold text-text-primary">{preview.title}</span>
          {preview.subtitle && <span className="block truncate text-[9.5px] text-text-secondary">{preview.subtitle}</span>}
        </span>
        <ExternalLink className="h-3 w-3 text-text-secondary" />
      </a>
    )
  }
  if (preview.kind === 'call') {
    return (
      <a href={preview.href || '#'} className="mb-1.5 flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-2">
        <Phone className="h-4 w-4 shrink-0 text-whatsapp-600" />
        <span className="text-[10.5px] font-bold text-text-primary">{preview.title}</span>
        {preview.phone && <span className="ml-auto text-[9.5px] text-text-secondary">{formatPhone(preview.phone)}</span>}
      </a>
    )
  }
  return (
    <a
      href={preview.href || undefined}
      target="_blank"
      rel="noreferrer"
      className="mb-1.5 block overflow-hidden rounded-lg border border-gray-200 bg-white"
    >
      {preview.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview.imageUrl} alt={preview.title || 'Attachment'} className="max-h-40 w-full object-cover" />
      )}
      <span className="block px-2 py-1.5 text-[10.5px] font-semibold text-text-primary">{preview.title || 'Attachment'}</span>
    </a>
  )
}
