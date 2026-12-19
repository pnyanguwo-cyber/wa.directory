'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut, Moon, Sun } from 'lucide-react'
import PortalShell, { type ShellNavGroup } from '@/components/portal/shell'
import AdminListings from '@/components/admin/admin-listings'
import AdminUploads from '@/components/admin/admin-uploads'
import AdminVerifications from '@/components/admin/admin-verifications'
import AdminCategories from '@/components/admin/admin-categories'
import AdminAreas from '@/components/admin/admin-areas'
import AdminRequests from '@/components/admin/admin-requests'
import AdminAddressRequests from '@/components/admin/admin-address-requests'
import AdminBanners from '@/components/admin/admin-banners'
import AdminVerticalBanners from '@/components/admin/admin-vertical-banners'
import AdminChats from '@/components/admin/admin-chats'
import AdminHarvest from '@/components/admin/admin-harvest'
import AdminStats from '@/components/admin/admin-stats'
import AdminRankings from '@/components/admin/admin-rankings'
import AdminSubscriptions from '@/components/admin/admin-subscriptions'
import AdminAccounts from '@/components/admin/admin-accounts'
import AdminNameContests from '@/components/admin/admin-name-contests'
import AdminPaymentEvents from '@/components/admin/admin-payment-events'
import AdminOrganizations from '@/components/admin/admin-organizations'
import AdminTeam from '@/components/admin/admin-team'
import AdminNeeds from '@/components/admin/admin-needs'
import AdminTranscripts from '@/components/admin/admin-transcripts'
import AdminActivityLog from '@/components/admin/admin-activity-log'
import AdminSupport from '@/components/admin/admin-support'
import AdminSettings from '@/components/admin/admin-settings'
import AdminHelp from '@/components/admin/admin-help'
import AdminAiUsage from '@/components/admin/admin-ai-usage'
import AdminAiControls from '@/components/admin/admin-ai-controls'
import AdminCosts from '@/components/admin/admin-costs'
import { ServiceCounter } from '@/components/admin/service-counter'
import AnalyticsPanel from '@/components/portal/analytics-view'
import Splash from '@/components/splash'
import { isChatMuted, playChatChime, unlockChatAudio } from '@/lib/chat-notify'

type Tab =
  | 'stats'
  | 'analytics'
  | 'ai-usage'
  | 'ai-controls'
  | 'costs'
  | 'listings'
  | 'uploads'
  | 'verifications'
  | 'categories'
  | 'areas'
  | 'requests'
  | 'addresses'
  | 'banners'
  | 'vertical-banners'
  | 'rankings'
  | 'payments'
  | 'subscriptions'
  | 'accounts'
  | 'organizations'
  | 'team'
  | 'contests'
  | 'chats'
  | 'harvest'
  | 'transcripts'
  | 'activity'
  | 'support'
  | 'needs'
  | 'settings'
  | 'help'

const NAV: ShellNavGroup[] = [
  {
    title: 'Overview',
    items: [
      { id: 'stats', label: 'Statistics', icon: 'dashboard' },
      { id: 'analytics', label: 'Analytics', icon: 'analytics' },
      { id: 'ai-usage', label: 'AI Usage', icon: 'analytics' },
      { id: 'ai-controls', label: 'AI Controls', icon: 'settings' },
      { id: 'costs', label: 'Running Costs', icon: 'payments' },
    ],
  },
  {
    title: 'Directory',
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: 'listings', label: 'Listings', icon: 'listings' },
      { id: 'uploads', label: 'Mass upload', icon: 'requests' },
      { id: 'verifications', label: 'Verifications', icon: 'verifications' },
      { id: 'categories', label: 'Categories', icon: 'categories' },
      { id: 'areas', label: 'Areas', icon: 'areas' },
      { id: 'requests', label: 'Requests', icon: 'requests' },
      { id: 'addresses', label: 'Addresses', icon: 'addresses' },
      { id: 'banners', label: 'Banners', icon: 'banners' },
      { id: 'vertical-banners', label: 'Side Banners', icon: 'banners' },
      { id: 'rankings', label: 'Rankings & Bids', icon: 'ranking' },
    ],
  },
  {
    title: 'Conversations',
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: 'chats', label: 'Chats', icon: 'chats' },
      { id: 'harvest', label: 'Harvest Data', icon: 'harvest' },
      { id: 'transcripts', label: 'Transcripts', icon: 'transcripts' },
      { id: 'activity', label: 'Activity Log', icon: 'analytics' },
      { id: 'support', label: 'Handovers', icon: 'requests' },
    ],
  },
  {
    title: 'Revenue',
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: 'payments', label: 'Payment Events', icon: 'payments' },
      { id: 'subscriptions', label: 'Subscriptions', icon: 'subscriptions' },
    ],
  },
  {
    title: 'People',
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: 'accounts', label: 'Accounts', icon: 'accounts' },
      { id: 'team', label: 'Team Contributions', icon: 'analytics' },
      { id: 'organizations', label: 'Organizations', icon: 'organizations' },
      { id: 'contests', label: 'Name Contests', icon: 'contests' },
      { id: 'needs', label: 'Needs & Digest', icon: 'needs' },
    ],
  },
  {
    title: 'System',
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: 'settings', label: 'Settings', icon: 'settings' },
      { id: 'help', label: 'Help & Support', icon: 'help' },
    ],
  },
]

const FLUSH_TABS: Tab[] = ['chats', 'harvest', 'analytics', 'ai-usage']

const TAB_IDS: Tab[] = [
  'stats',
  'analytics',
  'ai-usage',
  'ai-controls',
  'costs',
  'listings',
  'uploads',
  'verifications',
  'categories',
  'areas',
  'requests',
  'addresses',
  'banners',
  'vertical-banners',
  'rankings',
  'payments',
  'subscriptions',
  'accounts',
  'organizations',
  'team',
  'contests',
  'chats',
  'harvest',
  'transcripts',
  'activity',
  'support',
  'needs',
  'settings',
  'help',
]

function readTab(value: string | null): Tab {
  // Chats is where nearly all admin work happens, so it is the default screen.
  if (!value) return 'chats'
  return (TAB_IDS as string[]).includes(value) ? (value as Tab) : 'chats'
}

export default function AdminPage() {
  const router = useRouter()
  // The screen lives in the URL so refresh, back/forward and bookmarks keep
  // the admin where they were instead of always dropping them on Chats. The URL
  // is rewritten in place, so switching screens never costs a server round trip.
  const [tab, setTab] = useState<Tab>('chats')

  function goToTab(next: Tab) {
    setTab(next)
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (next === 'chats') params.delete('tab')
    else params.set('tab', next)
    const query = params.toString()
    window.history.replaceState(null, '', `/admin${query ? `?${query}` : ''}`)
  }

  // Land on the screen named in the link, then follow back/forward.
  useEffect(() => {
    setTab(readTab(new URLSearchParams(window.location.search).get('tab')))
    function onPop() {
      setTab(readTab(new URLSearchParams(window.location.search).get('tab')))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const [harvestPhone, setHarvestPhone] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  // Dark mode is an admin-portal preference only: the class is added for the
  // lifetime of this screen and removed on navigation, so public pages stay light.
  const [dark, setDark] = useState(false)
  const [themeReady, setThemeReady] = useState(false)
  const [unreadChats, setUnreadChats] = useState(0)
  const unreadRef = useRef(0)
  const [openHandovers, setOpenHandovers] = useState(0)
  const handoverRef = useRef(0)
  const [undelivered, setUndelivered] = useState(0)
  const undeliveredRef = useRef(0)
  // Who is at the keyboard: the dashboard has one shared password, so the
  // admin numbers the bot trusts are the identity every trail row is stamped
  // with. Without this, an approval cannot name the person who made it.
  const [operators, setOperators] = useState<{ phone: string; name: string; superAdmin: boolean }[]>([])
  const [actor, setActor] = useState('')

  useEffect(() => {
    let stopped = false
    async function loadActor() {
      try {
        const res = await fetch('/api/admin/actor', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (stopped) return
        setOperators(Array.isArray(data?.operators) ? data.operators : [])
        setActor(String(data?.current || ''))
      } catch {
        // Offline: the picker stays empty and trail rows are unattributed.
      }
    }
    loadActor()
    return () => {
      stopped = true
    }
  }, [])

  async function pickActor(phone: string) {
    setActor(phone)
    try {
      await fetch('/api/admin/actor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      })
    } catch {
      // The select already moved; a failed save just leaves the old cookie.
    }
  }

  // The chime needs one user gesture before the browser will let audio play.
  useEffect(() => {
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

  // A new customer message can land while the admin is on Listings or Stats,
  // so the badge and the chime live here, outside the Chats screen.
  useEffect(() => {
    let stopped = false
    let baseline = false
    async function poll() {
      try {
        const res = await fetch('/api/admin/chats?summary=1', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const next = Number(data?.unread) || 0
        const handovers = Number(data?.handovers) || 0
        const notDelivered = Number(data?.undelivered) || 0
        if (stopped) return
        // The first poll only sets the baseline; it must not chirp.
        const newChat = next > unreadRef.current
        const newHandover = handovers > handoverRef.current
        const newUndelivered = notDelivered > undeliveredRef.current
        if (baseline && (newChat || newHandover || newUndelivered) && !isChatMuted()) playChatChime()
        baseline = true
        unreadRef.current = next
        handoverRef.current = handovers
        undeliveredRef.current = notDelivered
        setUnreadChats(next)
        setOpenHandovers(handovers)
        setUndelivered(notDelivered)
      } catch {
        // Offline or a flaky request: keep the last known count.
      }
    }
    poll()
    const timer = setInterval(poll, 10_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll()
    }
    window.addEventListener('focus', poll)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('focus', poll)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // Tab title carries the count too, so a background tab still tells you.
  useEffect(() => {
    if (unreadChats <= 0) return
    const previous = document.title
    document.title = `(${unreadChats}) New chat${unreadChats === 1 ? '' : 's'} · ${previous}`
    return () => {
      document.title = previous
    }
  }, [unreadChats])

  useEffect(() => {
    try {
      setDark(localStorage.getItem('admin-theme') === 'dark')
    } catch {
      // Storage blocked: stay light.
    }
    setThemeReady(true)
  }, [])

  // Marks the document as the admin screen: on phones this keeps text fields at
  // 16px so iOS never zooms the page when a field takes focus.
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('admin-route')
    return () => root.classList.remove('admin-route')
  }, [])

  useEffect(() => {
    if (!themeReady) return
    const root = document.documentElement
    root.classList.toggle('admin-dark', dark)
    try {
      localStorage.setItem('admin-theme', dark ? 'dark' : 'light')
    } catch {
      // Preference is a nicety; the screen still works.
    }
    return () => root.classList.remove('admin-dark')
  }, [dark, themeReady])

  const nav = useMemo<ShellNavGroup[]>(() => {
    if (!unreadChats && !openHandovers && !undelivered) return NAV
    return NAV.map(group => ({
      ...group,
      items: group.items.map(item => {
        if (item.id === 'chats' && unreadChats) {
          return { ...item, badge: unreadChats, badgeTone: 'red' as const }
        }
        if (item.id === 'support' && openHandovers) {
          return { ...item, badge: openHandovers, badgeTone: 'amber' as const }
        }
        // A verification message Meta never delivered is work: the owner has
        // to be told by hand.
        if (item.id === 'verifications' && undelivered) {
          return { ...item, badge: undelivered, badgeTone: 'red' as const }
        }
        return item
      }),
    }))
  }, [unreadChats, openHandovers, undelivered])

  async function logout() {
    if (loggingOut) return
    setLoggingOut(true)
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin-login')
  }

  return (
    <>
      {loggingOut && <Splash label="Logging out..." />}
      <PortalShell
        brand="WA Directory"
        subtitle="Review listings, conversations and training data."
        nav={nav}
        activeId={tab}
        onNavigate={id => goToTab(readTab(id))}
        fullBleed={FLUSH_TABS.includes(tab)}
        flush={FLUSH_TABS.includes(tab)}
        actions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDark(value => !value)}
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="btn-secondary flex h-8 items-center gap-1.5 px-2.5 text-[11px] font-semibold"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
            </button>
            {operators.length > 0 && (
              <select
                value={actor}
                onChange={event => pickActor(event.target.value)}
                aria-label="Acting as"
                className="h-8 max-w-[10.5rem] rounded-lg border border-gray-200 bg-white px-1.5 text-[11px] font-semibold text-text-primary"
              >
                <option value="">Acting as…</option>
                {operators.map(operator => (
                  <option key={operator.phone} value={operator.phone}>
                    {operator.name ? `${operator.name} · ${operator.phone}` : operator.phone}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="btn-secondary flex h-8 items-center gap-1.5 px-2.5 text-[11px] font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        }
        footer={
          <div className="space-y-2">
            <ServiceCounter variant="compact" onOpenCosts={() => goToTab('costs')} />
            <div className="flex items-center gap-2 rounded-lg bg-whatsapp-50/80 px-2.5 py-2">
              <span className="h-1.5 w-1.5 rounded-full bg-whatsapp-500" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-whatsapp-800">Logged in</p>
                <p className="truncate text-[9.5px] text-text-secondary">
                  {actor ? `Acting as +${actor}` : 'Pick an admin to sign the log'}
                </p>
              </div>
            </div>
          </div>
        }
      >
        {tab === 'stats' && <AdminStats />}
        {tab === 'analytics' && (
          <AnalyticsPanel
            endpoint="/api/admin/analytics"
            title="Directory analytics"
            subtitle="Conversation volume, search demand and response performance across all businesses."
          />
        )}
        {tab === 'ai-usage' && <AdminAiUsage />}
        {tab === 'ai-controls' && <AdminAiControls />}
        {tab === 'costs' && <AdminCosts />}
        {tab === 'listings' && <AdminListings />}
        {tab === 'uploads' && <AdminUploads />}
        {tab === 'verifications' && <AdminVerifications />}
        {tab === 'rankings' && <AdminRankings />}
        {tab === 'payments' && <AdminPaymentEvents />}
        {tab === 'subscriptions' && <AdminSubscriptions />}
        {tab === 'accounts' && <AdminAccounts />}
        {tab === 'team' && <AdminTeam />}
        {tab === 'organizations' && <AdminOrganizations />}
        {tab === 'categories' && <AdminCategories />}
        {tab === 'areas' && <AdminAreas />}
        {tab === 'requests' && <AdminRequests />}
        {tab === 'addresses' && <AdminAddressRequests />}
        {tab === 'banners' && <AdminBanners />}
        {tab === 'vertical-banners' && <AdminVerticalBanners />}
        {tab === 'chats' && (
          <AdminChats
            onHarvest={phone => {
              setHarvestPhone(phone)
              goToTab('harvest')
            }}
          />
        )}
        {tab === 'harvest' && <AdminHarvest initialPhone={harvestPhone || undefined} />}
        {tab === 'needs' && <AdminNeeds />}
        {tab === 'transcripts' && <AdminTranscripts />}
        {tab === 'activity' && <AdminActivityLog />}
        {tab === 'support' && <AdminSupport />}
        {tab === 'settings' && <AdminSettings />}
        {tab === 'contests' && <AdminNameContests />}
        {tab === 'help' && <AdminHelp onGo={id => goToTab(readTab(id))} />}
      </PortalShell>
    </>
  )
}
