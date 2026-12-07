'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  Eye,
  LogIn,
  MessageCircle,
  MousePointerClick,
  Navigation,
  Pause,
  PencilLine,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Star,
  X,
} from 'lucide-react'

// Floating, live activity stream for the admin dashboard: what buyers, owners
// and the system are doing right now, in the bottom-right corner of every
// admin screen. Polls a cursor so it only ever fetches what is new.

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

const FILTERS: { id: string; label: string; kinds: string[] | null }[] = [
  { id: 'all', label: 'All', kinds: null },
  { id: 'visits', label: 'Visits', kinds: ['site_view', 'profile_view', 'qr_scan', 'chat_open'] },
  { id: 'searches', label: 'Searches', kinds: ['search_web', 'search_whatsapp'] },
  {
    id: 'chatbot',
    label: 'Chat bot',
    kinds: ['bot_message', 'search_whatsapp', 'chat_open'],
  },
  {
    id: 'clicks',
    label: 'Clicks',
    kinds: [
      'click_whatsapp',
      'click_call',
      'click_website',
      'click_my_site',
      'click_catalog',
      'click_directions',
      'click_social',
      'share',
    ],
  },
  { id: 'signins', label: 'Sign-ins', kinds: ['portal_login', 'portal_signup', 'admin_login', 'failed_login'] },
  { id: 'changes', label: 'Changes', kinds: ['site_change', 'listing_change', 'payment', 'review'] },
  { id: 'errors', label: 'Errors', kinds: ['error', 'failed_login'] },
]

const TONES: Record<string, { icon: typeof Eye; className: string }> = {
  site_view: { icon: Eye, className: 'bg-whatsapp-50 text-whatsapp-700' },
  profile_view: { icon: Eye, className: 'bg-whatsapp-50 text-whatsapp-700' },
  qr_scan: { icon: QrCode, className: 'bg-whatsapp-50 text-whatsapp-700' },
  chat_open: { icon: MessageCircle, className: 'bg-whatsapp-50 text-whatsapp-700' },
  bot_message: { icon: MessageCircle, className: 'bg-whatsapp-50 text-whatsapp-700' },
  search_web: { icon: Search, className: 'bg-sky-50 text-sky-700' },
  search_whatsapp: { icon: Search, className: 'bg-sky-50 text-sky-700' },
  click_whatsapp: { icon: MousePointerClick, className: 'bg-indigo-50 text-indigo-700' },
  click_call: { icon: MousePointerClick, className: 'bg-indigo-50 text-indigo-700' },
  click_website: { icon: MousePointerClick, className: 'bg-indigo-50 text-indigo-700' },
  click_my_site: { icon: MousePointerClick, className: 'bg-emerald-50 text-emerald-700' },
  click_catalog: { icon: MousePointerClick, className: 'bg-orange-50 text-orange-700' },
  click_directions: { icon: Navigation, className: 'bg-sky-50 text-sky-700' },
  click_social: { icon: Share2, className: 'bg-fuchsia-50 text-fuchsia-700' },
  review: { icon: Star, className: 'bg-amber-50 text-amber-700' },
  share: { icon: Share2, className: 'bg-indigo-50 text-indigo-700' },
  portal_login: { icon: LogIn, className: 'bg-amber-50 text-amber-700' },
  portal_signup: { icon: LogIn, className: 'bg-amber-50 text-amber-700' },
  admin_login: { icon: LogIn, className: 'bg-amber-50 text-amber-700' },
  failed_login: { icon: AlertTriangle, className: 'bg-red-50 text-red-600' },
  error: { icon: AlertTriangle, className: 'bg-red-50 text-red-600' },
  site_change: { icon: PencilLine, className: 'bg-violet-50 text-violet-700' },
  listing_change: { icon: PencilLine, className: 'bg-violet-50 text-violet-700' },
  payment: { icon: PencilLine, className: 'bg-violet-50 text-violet-700' },
}

function timeAgo(iso: string, now: number): string {
  const at = new Date(iso).getTime()
  if (!Number.isFinite(at)) return ''
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function channelLabel(channel: string): string {
  if (channel === 'whatsapp') return 'WhatsApp'
  if (channel === 'portal') return 'Owner portal'
  if (channel === 'admin') return 'Admin'
  if (channel === 'web') return 'Website'
  return ''
}

type FeedMode = 'admin' | 'public' | 'off'

const UI_COOKIE = 'admin_ui'
const PUBLIC_CACHE = 'activity-feed-public'
// Remembered as distance from the right/bottom edges, so a dragged pill keeps
// its corner through rotation and window resizing instead of drifting away.
const POS_KEY = 'admin-activity-pos'

type FeedPos = { right: number; bottom: number }

// Bottom edge of the sticky site navbar, or 8px when there is no navbar.
function navBottom(): number {
  if (typeof document === 'undefined') return 8
  const nav = document.querySelector('nav[aria-label="Main navigation"]')
  return nav ? Math.max(8, nav.getBoundingClientRect().bottom) : 8
}

// Cheap, request-free check: the admin login sets a readable `admin_ui` cookie
// that carries no authority. Without it (and away from /admin) the feed never
// mounts, so visitors do not poll an endpoint that would only 401 them.
function adminFlagPresent(): boolean {
  try {
    return document.cookie
      .split(';')
      .some(part => part.trim() === `${UI_COOKIE}=1`)
  } catch {
    return false
  }
}

function rememberAdminFlag() {
  try {
    if (adminFlagPresent()) return
    document.cookie = `${UI_COOKIE}=1; path=/; max-age=86400; samesite=lax`
  } catch {
    // Cookies blocked: the feed still works for this page view.
  }
}

function forgetAdminFlag() {
  try {
    document.cookie = `${UI_COOKIE}=; path=/; max-age=0; samesite=lax`
  } catch {
    // Nothing to clear.
  }
}

export default function ActivityFeed() {
  // null = still deciding. 'admin' polls the guarded endpoint, 'public' polls
  // the published one, 'off' renders nothing at all.
  const [mode, setMode] = useState<FeedMode | null>(null)
  const [open, setOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [filter, setFilter] = useState('all')
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [unread, setUnread] = useState(0)
  const [connected, setConnected] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [expanded, setExpanded] = useState<number | null>(null)
  const cursor = useRef(0)
  const listRef = useRef<HTMLDivElement | null>(null)
  const openRef = useRef(open)
  openRef.current = open
  const eventsRef = useRef<ActivityEvent[]>([])
  eventsRef.current = events

  // Dragging: the pill can be moved anywhere so it stops covering the screen,
  // and its spot is remembered for this browser.
  const [pos, setPos] = useState<FeedPos | null>(null)
  const posRef = useRef<FeedPos | null>(null)
  posRef.current = pos
  const [pillHeight, setPillHeight] = useState(44)
  const [pillWidth, setPillWidth] = useState(110)
  const [viewport, setViewport] = useState({ w: 0, h: 0 })
  // Installed on a phone the browser draws its home indicator over the bottom
  // safe area, so a pill parked at 8px would sit on top of it.
  const [safeBottom, setSafeBottom] = useState(0)
  const pillRef = useRef<HTMLButtonElement | null>(null)
  const dragRef = useRef<{
    startX: number
    startY: number
    right: number
    bottom: number
    w: number
    h: number
    moved: boolean
  } | null>(null)
  const suppressClickRef = useRef(false)

  useEffect(() => {
    function measure() {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
      const probe = document.createElement('div')
      probe.style.cssText =
        'position:fixed;bottom:0;left:0;width:0;height:env(safe-area-inset-bottom);visibility:hidden;pointer-events:none'
      document.body.appendChild(probe)
      setSafeBottom(probe.getBoundingClientRect().height || 0)
      probe.remove()
    }
    measure()
    try {
      const raw = localStorage.getItem(POS_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as Partial<FeedPos> | null
        if (typeof saved?.right === 'number' && typeof saved?.bottom === 'number') {
          setPos({ right: saved.right, bottom: saved.bottom })
        }
      }
    } catch {
      // Storage blocked or corrupt: keep the default corner.
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  // The site navbar is sticky above the pill: a spot under it would leave the
  // pill visible but impossible to tap, so the top of that bar is the ceiling.
  const topInset = Math.max(8, navBottom())

  // Keep a remembered spot on screen when the window shrinks or rotates.
  useEffect(() => {
    if (!pos || !viewport.w) return
    const pill = pillRef.current
    const w = pill?.offsetWidth ?? pillWidth
    const h = pill?.offsetHeight ?? pillHeight
    const edge = 8 + safeBottom
    const right = Math.min(Math.max(8, pos.right), Math.max(8, viewport.w - w - 8))
    const bottom = Math.min(
      Math.max(edge, pos.bottom),
      Math.max(edge, viewport.h - h - topInset - 8)
    )
    if (right !== pos.right || bottom !== pos.bottom) setPos({ right, bottom })
  }, [pos, viewport, pillHeight, pillWidth, safeBottom, topInset])

  function startDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const pill = pillRef.current
    if (!pill) return
    // A fresh press always counts as a tap until it actually moves.
    suppressClickRef.current = false
    const rect = pill.getBoundingClientRect()
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      right: pos ? pos.right : window.innerWidth - rect.right,
      bottom: pos ? pos.bottom : window.innerHeight - rect.bottom,
      w: rect.width,
      h: rect.height,
      moved: false,
    }
    setPillHeight(rect.height)
    setPillWidth(rect.width)
    try {
      pill.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is a nicety; moves still arrive on the button.
    }
  }

  function moveDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    // A small wobble should still count as a tap, not a drag.
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return
    drag.moved = true
    const vw = window.innerWidth
    const vh = window.innerHeight
    const edge = 8 + safeBottom
    const next: FeedPos = {
      right: Math.min(Math.max(8, drag.right - dx), Math.max(8, vw - drag.w - 8)),
      bottom: Math.min(
        Math.max(edge, drag.bottom - dy),
        Math.max(edge, vh - drag.h - topInset - 8)
      ),
    }
    posRef.current = next
    setPos(next)
  }

  function endDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    dragRef.current = null
    try {
      pillRef.current?.releasePointerCapture(event.pointerId)
    } catch {
      // Already released.
    }
    if (!drag || !drag.moved) return
    // Stop the click that follows the drag from toggling the panel.
    suppressClickRef.current = true
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(posRef.current))
    } catch {
      // Preference is not worth failing over.
    }
  }

  const load = useCallback(async (initial: boolean) => {
    if (!mode || mode === 'off') return
    try {
      const after = initial ? 0 : cursor.current
      const endpoint = mode === 'public' ? '/api/activity/public' : '/api/admin/activity'
      const res = await fetch(`${endpoint}?after=${after}&limit=${mode === 'public' ? 30 : 60}`, {
        cache: 'no-store',
      })
      if (res.status === 401 || res.status === 404) {
        // Signed out, the session expired, or an admin just unpublished the
        // feed. Stop polling and disappear without a trace.
        if (mode === 'admin') forgetAdminFlag()
        setMode('off')
        return
      }
      if (!res.ok) {
        setConnected(false)
        return
      }
      if (mode === 'admin') rememberAdminFlag()
      const data = await res.json()
      setConnected(true)
      const incoming: ActivityEvent[] = Array.isArray(data?.events) ? data.events : []
      const nextCursor = Number(data?.cursor) || cursor.current
      cursor.current = Math.max(cursor.current, nextCursor)
      if (incoming.length === 0) return
      const seen = new Set(eventsRef.current.map(event => event.id))
      const fresh = incoming.filter(event => !seen.has(event.id))
      if (fresh.length === 0) return
      // Only badge while the panel is closed, so the count always means
      // "things that arrived since you last looked".
      if (!initial && !openRef.current) setUnread(count => count + fresh.length)
      setEvents(previous => [...fresh, ...previous].slice(0, 200))
    } catch {
      setConnected(false)
    }
  }, [mode])

  // Decide whether this browser may see the feed at all before doing any
  // network work. A signed-in admin always can. Everyone else is asked once
  // per tab session whether an admin has published the feed — no event data
  // ever moves until that answer is yes.
  useEffect(() => {
    // /admin is behind middleware, but /admin-login is not: matching the bare
    // prefix made the login page poll the guarded feed and log a 401 for every
    // visitor who had not signed in yet.
    const path = window.location.pathname
    const adminArea = path === '/admin' || path.startsWith('/admin/')
    if (adminFlagPresent() || adminArea) {
      setMode('admin')
      return
    }
    let stopped = false
    try {
      const cached = sessionStorage.getItem(PUBLIC_CACHE)
      if (cached === 'on') {
        setMode('public')
        return
      }
      if (cached === 'off') {
        setMode('off')
        return
      }
    } catch {
      // Storage blocked: fall through to the one-time probe.
    }
    fetch('/api/activity/public?probe=1', { cache: 'no-store' })
      .then(res => {
        if (stopped) return
        const on = res.ok
        try {
          sessionStorage.setItem(PUBLIC_CACHE, on ? 'on' : 'off')
        } catch {
          // Private mode: decide per page view instead.
        }
        setMode(on ? 'public' : 'off')
      })
      .catch(() => {
        if (!stopped) setMode('off')
      })
    return () => {
      stopped = true
    }
  }, [])

  // First page, then a slow poll. Polling stops while paused so the admin can
  // read a run of events without the list moving under them.
  useEffect(() => {
    if (!mode || mode === 'off' || paused) return
    let stopped = false
    load(true)
    // Admins get near-real-time; public browsers are kinder to the database.
    const interval = mode === 'public' ? 10_000 : 3000
    const timer = setInterval(() => {
      if (stopped) return
      if (document.visibilityState === 'hidden') return
      load(false)
    }, interval)
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(false)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [mode, paused, load])

  // "12s ago" has to keep counting even when no new events arrive.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!mode || mode === 'off') return
    // Admins keep their last choice; public visitors get just the small pill
    // so the feed never covers the page they came to read.
    if (mode === 'public') {
      setOpen(false)
      return
    }
    // A phone has no room for the panel and the page under it: the inbox would
    // open hidden behind the feed. There the pill is the whole story until it
    // is tapped.
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      setOpen(false)
      return
    }
    try {
      if (localStorage.getItem('admin-activity-collapsed') === '1') return
      setOpen(true)
    } catch {
      // Storage blocked: start open.
      setOpen(true)
    }
  }, [mode])

  async function refreshNow() {
    setRefreshing(true)
    try {
      await load(false)
      // A manual refresh means "show me the newest first" — pin the list to
      // the top so the latest events are in view.
      if (listRef.current) listRef.current.scrollTop = 0
    } finally {
      setRefreshing(false)
    }
  }

  function toggle() {
    setOpen(value => {
      const next = !value
      if (next) setUnread(0)
      if (mode === 'admin') {
        try {
          localStorage.setItem('admin-activity-collapsed', next ? '0' : '1')
        } catch {
          // Preference is not worth failing over.
        }
      }
      return next
    })
  }

  const activeKinds = useMemo(
    () => FILTERS.find(entry => entry.id === filter)?.kinds || null,
    [filter]
  )
  const visible = useMemo(
    () => (activeKinds ? events.filter(event => activeKinds.includes(event.kind)) : events),
    [events, activeKinds]
  )

  if (!mode || mode === 'off') return null

  // The panel opens towards whichever side has room, so the pill can live
  // anywhere on the screen, including the top half.
  const pillBottomInset = pos ? pos.bottom : 16
  // Nothing may slide under the sticky navbar: it would cover the panel's own
  // title row and swallow taps meant for it.
  const spaceAbove = Math.max(0, viewport.h - pillBottomInset - pillHeight - topInset - 16)
  const spaceBelow = Math.max(0, pillBottomInset - 16)
  const openUp = spaceAbove >= spaceBelow
  // Anchored to the viewport rather than to the pill: a pill dragged to the
  // middle of a phone screen used to open the panel half past the edge.
  const panelWidth = Math.min(368, Math.max(0, viewport.w - 16))
  const pillRightEdge = viewport.w - (pos ? pos.right : 16)
  const pillLeftEdge = pillRightEdge - pillWidth
  const roomRight = viewport.w - pillLeftEdge - 8
  const preferredLeft = roomRight >= panelWidth ? pillLeftEdge : pillRightEdge - panelWidth
  const panelLeft = Math.min(Math.max(8, preferredLeft), Math.max(8, viewport.w - panelWidth - 8))
  const panelStyle: CSSProperties = viewport.w
    ? {
        position: 'fixed',
        left: panelLeft,
        width: panelWidth,
        ...(openUp
          ? { bottom: pillBottomInset + pillHeight + 8 }
          : { top: viewport.h - pillBottomInset + 8 }),
        maxHeight: Math.min(
          Math.max(200, Math.round(viewport.h * 0.7)),
          Math.max(120, openUp ? spaceAbove : spaceBelow)
        ),
      }
    : { bottom: 'calc(100% + 0.5rem)', right: 0, maxHeight: 'min(70vh, 30rem)' }

  return (
    <div
      className={`fixed z-40 flex flex-col items-end gap-2 print:hidden ${
        pos
          ? ''
          : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 w-[min(23rem,calc(100vw-2rem))]'
      }`}
      style={pos ? { right: pos.right, bottom: pos.bottom } : undefined}
    >
      {open && (
        <div
          style={panelStyle}
          className="absolute flex w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-dropdown"
        >
          <div className="flex items-center gap-2 border-b border-gray-100 bg-gradient-to-r from-white to-whatsapp-50/60 px-3 py-2.5">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                paused ? 'bg-gray-300' : connected ? 'animate-pulse bg-whatsapp-500' : 'bg-amber-400'
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold leading-tight text-text-primary">Live activity</p>
              <p className="truncate text-[10px] leading-tight text-text-secondary">
                {paused
                  ? 'Paused — the list will not move'
                  : connected
                    ? mode === 'public'
                      ? 'What is happening across the directory right now'
                      : 'Views, searches, clicks, reviews and changes'
                    : 'Reconnecting…'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaused(value => !value)}
              title={paused ? 'Resume live updates' : 'Pause live updates'}
              aria-label={paused ? 'Resume live updates' : 'Pause live updates'}
              aria-pressed={paused}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-all duration-150 hover:bg-gray-100 hover:text-text-primary active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp-400"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={refreshNow}
              disabled={refreshing}
              title={refreshing ? 'Refreshing…' : 'Refresh now'}
              aria-label="Refresh now"
              aria-busy={refreshing}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-all duration-150 hover:bg-gray-100 hover:text-text-primary active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp-400 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={toggle}
              title="Hide activity"
              aria-label="Hide activity"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-all duration-150 hover:bg-gray-100 hover:text-text-primary active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-gray-100 px-2.5 py-1.5">
            {FILTERS.filter(
              entry => mode === 'admin' || ['all', 'visits', 'clicks', 'changes'].includes(entry.id)
            ).map(entry => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setFilter(entry.id)}
                aria-pressed={filter === entry.id}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp-400 ${
                  filter === entry.id
                    ? 'bg-text-primary text-white shadow-sm'
                    : 'bg-gray-100 text-text-secondary hover:bg-gray-200 hover:text-text-primary'
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>

          <div ref={listRef} className="min-h-[7rem] flex-1 overflow-y-auto">
            {visible.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1 px-4 py-8 text-center">
                <Radio className="h-4 w-4 text-gray-300" />
                <p className="text-[11px] text-text-secondary">
                  {events.length === 0 ? 'Listening for activity…' : 'Nothing in this filter yet.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {visible.map(event => {
                  const tone = TONES[event.kind] || {
                    icon: Activity,
                    className: 'bg-gray-100 text-text-secondary',
                  }
                  const Icon = tone.icon
                  const channel = channelLabel(event.channel)
                  return (
                    <li key={event.id} className="animate-[activityIn_0.35s_ease-out]">
                      <button
                        type="button"
                        onClick={() => setExpanded(value => (value === event.id ? null : event.id))}
                        aria-expanded={expanded === event.id}
                        className={`group flex w-full cursor-pointer items-start gap-2 px-3 py-2 text-left transition-colors duration-150 hover:bg-surface active:bg-surface/80 focus-visible:outline-none focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-whatsapp-400 ${
                          expanded === event.id ? 'bg-surface/70' : ''
                        }`}
                      >
                        <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${tone.className}`}>
                          <Icon className="h-3 w-3" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-1.5">
                            <span className="truncate text-[11.5px] font-semibold text-text-primary">
                              {event.business_name || event.actor || 'Visitor'}
                            </span>
                            <span className="shrink-0 text-[9.5px] text-text-secondary">
                              {timeAgo(event.created_at, now)}
                            </span>
                          </span>
                          <span className="block truncate text-[11px] text-text-secondary">{event.summary}</span>
                          {mode === 'admin' && event.detail && expanded === event.id && (
                            <span className="mt-1 block break-words rounded-md bg-surface px-1.5 py-1 font-mono text-[10px] text-text-secondary">
                              {Object.entries(event.detail)
                                .map(([key, value]) => `${key}: ${String(value)}`)
                                .join(' · ')}
                            </span>
                          )}
                        </span>
                      </button>
                      {channel && (
                        <p className="-mt-1 pb-1.5 pl-11 text-[9.5px] uppercase tracking-eyebrow text-gray-400">
                          {channel}
                          {event.actor ? ` · ${event.actor}` : ''}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 px-3 py-1.5">
            <p className="text-[9.5px] text-text-secondary">
              {paused ? 'Paused' : 'Live · refreshes every 3s'} · {events.length} recent
            </p>
            <button
              type="button"
              onClick={toggle}
              className="cursor-pointer rounded-md px-2 py-0.5 text-[9.5px] font-semibold text-whatsapp-700 transition-colors duration-150 hover:bg-whatsapp-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp-400"
            >
              Hide
            </button>
          </div>
        </div>
      )}

      <button
        ref={pillRef}
        type="button"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={() => {
          // A drag ends with a click; that must not also toggle the panel.
          if (suppressClickRef.current) {
            suppressClickRef.current = false
            return
          }
          toggle()
        }}
        style={{ touchAction: 'none' }}
        className="flex cursor-grab touch-none select-none items-center gap-2 rounded-full border border-gray-200 bg-white px-3.5 py-2.5 shadow-card transition-all duration-150 hover:border-whatsapp-200 hover:shadow-card-hover active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-whatsapp-400 focus-visible:ring-offset-2"
        aria-expanded={open}
        title={`${open ? 'Hide live activity' : 'Show live activity'} — drag to move`}
      >
        <span className="relative flex h-2 w-2">
          <span
            className={`absolute inline-flex h-full w-full rounded-full ${
              paused ? '' : 'animate-ping bg-whatsapp-400 opacity-60'
            }`}
          />
          <span className={`relative inline-flex h-2 w-2 rounded-full ${paused ? 'bg-gray-400' : 'bg-whatsapp-500'}`} />
        </span>
        <span className="text-[11px] font-bold text-text-primary">Activity</span>
        {unread > 0 && (
          <span className="rounded-full bg-whatsapp-500 px-1.5 text-[10px] font-bold leading-4 text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-text-secondary" />
        ) : (
          <Activity className="h-3.5 w-3.5 text-text-secondary" />
        )}
      </button>
    </div>
  )
}
