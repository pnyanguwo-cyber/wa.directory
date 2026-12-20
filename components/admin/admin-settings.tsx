'use client'

import { useCallback, useEffect, useState } from 'react'
import { AdminSectionHeader, adminFetch } from './shared'
import AdminPricing from './admin-pricing'

type Routing = {
  forwardTo: string[]
  forwardOnAdminAdd: boolean
  confirmSelfRegistration: boolean
  agentReceipt: boolean
}

const DEFAULT_ROUTING: Routing = {
  forwardTo: [],
  forwardOnAdminAdd: true,
  confirmSelfRegistration: true,
  agentReceipt: true,
}

type TemplateHealth = {
  status: 'unknown' | 'ok' | 'failed'
  lastOkAt: string | null
  lastFailAt: string | null
  lastError: string
  lastTo: string
  flaggedAt: string | null
  flaggedCount: number
}

function shortWhen(iso: string | null): string {
  if (!iso) return 'never'
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function AdminSettings() {
  const [enabled, setEnabled] = useState(false)
  const [price, setPrice] = useState('$3/month')
  const [adminSet, setAdminSet] = useState(false)
  const [botNumber, setBotNumber] = useState('')
  const [root, setRoot] = useState('')
  const [allowlist, setAllowlist] = useState<string[]>([])
  const [agents, setAgents] = useState<string[]>([])
  const [newAdmin, setNewAdmin] = useState('')
  const [newAgent, setNewAgent] = useState('')
  const [adminMsg, setAdminMsg] = useState('')
  const [chOverride, setChOverride] = useState('')
  const [chEnv, setChEnv] = useState('')
  const [chInput, setChInput] = useState('')
  const [chMsg, setChMsg] = useState('')
  const [activityPublic, setActivityPublic] = useState(false)
  const [activityMsg, setActivityMsg] = useState('')
  const [adminAlerts, setAdminAlerts] = useState(true)
  const [adminAlertsMsg, setAdminAlertsMsg] = useState('')
  const [autoSite, setAutoSite] = useState(false)
  const [autoSiteMsg, setAutoSiteMsg] = useState('')
  const [windowAlertEnabled, setWindowAlertEnabled] = useState(true)
  const [windowAlertLead, setWindowAlertLead] = useState(3)
  const [windowAlertMsg, setWindowAlertMsg] = useState('')
  const [websiteEnabled, setWebsiteEnabled] = useState(true)
  const [websitePitch, setWebsitePitch] = useState('')
  const [websiteMsg, setWebsiteMsg] = useState('')
  // Order-template test send (WhatsApp Utility alert to a chosen number)
  const [testPhone, setTestPhone] = useState('')
  const [testBusy, setTestBusy] = useState(false)
  const [testMsg, setTestMsg] = useState('')
  const [templateHealth, setTemplateHealth] = useState<TemplateHealth | null>(null)
  const [routing, setRouting] = useState<Routing>(DEFAULT_ROUTING)
  const [newForward, setNewForward] = useState('')
  const [routingMsg, setRoutingMsg] = useState('')
  const [routingBusy, setRoutingBusy] = useState(false)
  const [launchAt, setLaunchAt] = useState<string | null>(null)
  const [launchMsg, setLaunchMsg] = useState('')
  const [launchConfirm, setLaunchConfirm] = useState(false)
  const [countAt, setCountAt] = useState<string | null>(null)
  const [countMsg, setCountMsg] = useState('')
  const [countConfirm, setCountConfirm] = useState(false)
  const [countPassword, setCountPassword] = useState('')
  const [countMode, setCountMode] = useState<'reset' | 'clear'>('reset')
  const [pwdCurrent, setPwdCurrent] = useState('')
  const [pwdNew, setPwdNew] = useState('')
  const [pwdConfirm, setPwdConfirm] = useState('')
  const [pwdMsg, setPwdMsg] = useState('')
  const [pwdBusy, setPwdBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')
  // Payment gateway + pricing controls
  const [payEnabled, setPayEnabled] = useState(true)
  const [payBusiness, setPayBusiness] = useState({ '1m': 2, '6m': 10, '12m': 20 })
  const [payPersonal, setPayPersonal] = useState({ '1m': 1, '6m': 5, '12m': 10 })
  const [payBidMin, setPayBidMin] = useState(0.10)
  const [payBidTakeover, setPayBidTakeover] = useState(2)
  const [payBidNationwide, setPayBidNationwide] = useState(0.10)
  const [payMsg, setPayMsg] = useState('')
  const [payBusy, setPayBusy] = useState(false)
  // Bot message overrides (JSON editor)
  const [botMessagesText, setBotMessagesText] = useState('{}')
  const [botMsgMsg, setBotMsgMsg] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await adminFetch('/api/admin/bot-settings')
    setEnabled(!!data?.enabled)
    setPrice(data?.price || '$3/month')
    setAdminSet(!!data?.adminWhatsAppSet)
    setBotNumber(String(data?.botNumber || ''))
    setRoot(data?.root || '')
    setAllowlist(Array.isArray(data?.allowlist) ? data.allowlist : [])
    setAgents(Array.isArray(data?.agents) ? data.agents : [])
    setChOverride(data?.channelLink?.override || '')
    setChEnv(data?.channelLink?.env || '')
    setActivityPublic(data?.activityFeedPublic === true)
    setAdminAlerts(data?.adminWhatsAppAlerts !== false)
    setAutoSite(data?.autoSiteOnRegistration === true)
    setWindowAlertEnabled(data?.replyWindowAlert?.enabled !== false)
    setWindowAlertLead(Number(data?.replyWindowAlert?.leadHours) || 3)
    setWebsiteEnabled(data?.websiteReply?.enabled !== false)
    setWebsitePitch(data?.websiteReply?.pitch || '')
    setRouting({
      forwardTo: Array.isArray(data?.registrationRouting?.forwardTo) ? data.registrationRouting.forwardTo : [],
      forwardOnAdminAdd: data?.registrationRouting?.forwardOnAdminAdd !== false,
      confirmSelfRegistration: data?.registrationRouting?.confirmSelfRegistration !== false,
      agentReceipt: data?.registrationRouting?.agentReceipt !== false,
    })
    setLaunchAt(data?.launchAt || null)
    setCountAt(data?.countAt || null)
    // Payment settings
    const ps = data?.paymentSettings
    if (ps && typeof ps === 'object') {
      setPayEnabled(ps.enabled !== false)
      if (ps.business) setPayBusiness({ '1m': ps.business['1m'] ?? 2, '6m': ps.business['6m'] ?? 10, '12m': ps.business['12m'] ?? 20 })
      if (ps.personal) setPayPersonal({ '1m': ps.personal['1m'] ?? 1, '6m': ps.personal['6m'] ?? 5, '12m': ps.personal['12m'] ?? 10 })
      if (ps.bidding) {
        setPayBidMin(ps.bidding.minBid ?? 0.10)
        setPayBidTakeover(ps.bidding.takeoverMultiplier ?? 2)
        setPayBidNationwide(ps.bidding.nationwideTownFee ?? 0.10)
      }
    }
    // Bot messages
    try {
      setBotMessagesText(JSON.stringify(data?.botMessages || {}, null, 2))
    } catch {
      setBotMessagesText('{}')
    }
    const health = await adminFetch('/api/admin/order-template')
    if (health.ok && health.data?.health) setTemplateHealth(health.data.health)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function save(nextEnabled: boolean) {
    setMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ enabled: nextEnabled, price }),
    })
    setMsg(ok ? `Saved — priority supplier ${nextEnabled ? 'ON' : 'OFF'}` : `Failed: ${data?.error || 'unknown'}`)
    load()
  }

  async function adminAction(action: 'admin_add' | 'admin_del', number?: string) {
    setAdminMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action, number: number || newAdmin }),
    })
    if (!ok) {
      setAdminMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    if (action === 'admin_add') setNewAdmin('')
    if (action === 'admin_add') setAdminMsg('Added — they can now run bot commands.')
    if (action === 'admin_del') setAdminMsg('Removed.')
    load()
  }

  async function agentAction(action: 'agent_add' | 'agent_del', number?: string) {
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action, number: number || newAgent }),
    })
    if (!ok) return
    if (action === 'agent_add') setNewAgent('')
    load()
  }

  async function channelAction(action: 'channel_set' | 'channel_clear') {
    setChMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action, link: chInput }),
    })
    if (!ok) {
      setChMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setChInput('')
    setChMsg(action === 'channel_set' ? 'Channel link saved.' : 'Cleared — using the env link again.')
    load()
  }

  async function sendTestOrderTemplate() {
    setTestMsg('')
    setTestBusy(true)
    const { ok, data } = await adminFetch('/api/admin/order-template', {
      method: 'POST',
      body: JSON.stringify({ phone: testPhone }),
    })
    setTestBusy(false)
    if (data?.health) setTemplateHealth(data.health)
    else if (!ok) {
      // A refusal is recorded server-side; pull the fresh state to show it.
      const res = await adminFetch('/api/admin/order-template')
      if (res.ok && res.data?.health) setTemplateHealth(res.data.health)
    }
    setTestMsg(
      ok
        ? `✅ Meta accepted it for ${data?.to || testPhone} — check that handset.`
        : `⚠️ ${data?.error || 'Send failed.'}`
    )
  }

  async function saveActivityFeed(nextEnabled: boolean) {
    setActivityMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'activity_feed_public_set', enabled: nextEnabled }),
    })
    if (!ok) {
      setActivityMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setActivityPublic(nextEnabled)
    setActivityMsg(
      nextEnabled
        ? 'Saved — the live activity feed now shows to every visitor.'
        : 'Saved — the live activity feed is admin-only again.'
    )
  }

  async function saveAdminAlerts(nextEnabled: boolean) {
    setAdminAlertsMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'admin_alerts_set', enabled: nextEnabled }),
    })
    if (!ok) {
      setAdminAlertsMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setAdminAlerts(nextEnabled)
    setAdminAlertsMsg(
      nextEnabled
        ? 'Saved — admin WhatsApp messages are ON.'
        : 'Saved — all automatic WhatsApp messages to admin numbers are OFF.'
    )
  }

  async function saveAutoSite(nextEnabled: boolean) {
    setAutoSiteMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'auto_site_registration_set', enabled: nextEnabled }),
    })
    if (!ok) {
      setAutoSiteMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setAutoSite(nextEnabled)
    setAutoSiteMsg(
      nextEnabled
        ? 'Saved — new listings now get an automatic website and AI site copy.'
        : 'Saved — new listings no longer get an automatic website. You can still turn a website on for one listing later.'
    )
  }

  async function saveReplyWindowAlert(nextEnabled: boolean) {
    setWindowAlertMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({
        action: 'reply_window_set',
        enabled: nextEnabled,
        leadHours: windowAlertLead,
      }),
    })
    if (!ok) {
      setWindowAlertMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setWindowAlertEnabled(nextEnabled)
    setWindowAlertMsg(
      nextEnabled
        ? `Saved — admins are warned ${windowAlertLead}h before the 24h window closes.`
        : 'Saved — reply-window warnings are OFF.'
    )
    load()
  }

  async function saveWebsiteReply(nextEnabled: boolean) {
    setWebsiteMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'website_reply_set', enabled: nextEnabled, pitch: websitePitch }),
    })
    if (!ok) {
      setWebsiteMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setWebsiteEnabled(nextEnabled)
    setWebsiteMsg(
      nextEnabled
        ? 'Saved — website requests get the listing/site answer.'
        : 'Saved — website requests fall back to a normal search.'
    )
    load()
  }

  async function saveRouting(next: Routing = routing) {
    setRoutingBusy(true)
    setRoutingMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'registration_routing_set', ...next }),
    })
    setRoutingBusy(false)
    if (!ok) {
      setRoutingMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    const saved = data?.registrationRouting
    if (saved) {
      setRouting({
        forwardTo: Array.isArray(saved.forwardTo) ? saved.forwardTo : [],
        forwardOnAdminAdd: saved.forwardOnAdminAdd !== false,
        confirmSelfRegistration: saved.confirmSelfRegistration !== false,
        agentReceipt: saved.agentReceipt !== false,
      })
    }
    setRoutingMsg('Saved — new registrations follow these rules.')
  }

  function addForwardNumber() {
    const digits = newForward.replace(/\D/g, '')
    if (digits.length < 10) {
      setRoutingMsg('Use a full number, e.g. 2637…')
      return
    }
    if (routing.forwardTo.includes(digits)) {
      setRoutingMsg('That number is already on the list.')
      return
    }
    setNewForward('')
    setRoutingMsg('')
    saveRouting({ ...routing, forwardTo: [...routing.forwardTo, digits] })
  }

  function removeForwardNumber(number: string) {
    saveRouting({ ...routing, forwardTo: routing.forwardTo.filter(n => n !== number) })
  }

  function toggleRouting(key: 'forwardOnAdminAdd' | 'confirmSelfRegistration' | 'agentReceipt') {
    saveRouting({ ...routing, [key]: !routing[key] })
  }

  async function launchAction(action: 'launch_reset' | 'launch_clear') {
    setLaunchMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action }),
    })
    if (!ok) {
      setLaunchMsg(`Failed: ${data?.error || 'unknown'}`)
      return
    }
    setLaunchConfirm(false)
    setLaunchMsg(
      action === 'launch_reset'
        ? 'Done — the dashboard now counts from right now. Nothing was deleted.'
        : 'Reset cleared — the dashboard shows the full history again.'
    )
    load()
  }

  async function countAction(action: 'launch_counts_reset' | 'launch_counts_clear') {
    setCountMsg('')
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action, password: countPassword }),
    })
    if (!ok) {
      setCountMsg(
        data?.error === 'wrong password'
          ? 'Wrong password — counts were not changed.'
          : `Failed: ${data?.error || 'unknown'}`
      )
      return
    }
    setCountConfirm(false)
    setCountPassword('')
    setCountMsg(
      action === 'launch_counts_reset'
        ? 'Done — business counts now start from right now. The directory was not touched.'
        : 'Count reset cleared — totals include every business again.'
    )
    load()
  }

  async function savePaymentSettings() {
    setPayBusy(true)
    setPayMsg('')
    const settings = {
      enabled: payEnabled,
      business: payBusiness,
      personal: payPersonal,
      bidding: { minBid: payBidMin, takeoverMultiplier: payBidTakeover, nationwideTownFee: payBidNationwide },
    }
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'payment_settings_set', settings }),
    })
    setPayBusy(false)
    setPayMsg(ok ? 'Saved — payment settings updated.' : `Failed: ${data?.error || 'unknown'}`)
  }

  async function saveBotMessages() {
    setBotMsgMsg('')
    let parsed: Record<string, string>
    try {
      parsed = JSON.parse(botMessagesText || '{}')
    } catch {
      setBotMsgMsg('Invalid JSON — fix and try again.')
      return
    }
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'POST',
      body: JSON.stringify({ action: 'bot_messages_set', messages: parsed }),
    })
    setBotMsgMsg(ok ? 'Saved — bot message overrides updated.' : `Failed: ${data?.error || 'unknown'}`)
  }

  const activeLink = chOverride || chEnv
  const chSource = activeLink ? (chOverride ? 'dashboard override' : 'Vercel env CHANNEL_LINK') : ''

  return (
    <div className="space-y-6">
      <AdminSectionHeader title="Bot Settings" subtitle="Feature switches live here; dormant ones stay off until you flip them" />

      {loading && <p className="text-sm text-text-secondary">Loading…</p>}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">📡 Live activity feed</h3>
              <p className="text-xs text-text-secondary mt-1">
                By default the floating activity feed only appears to a signed-in admin, on any page. Turn this
                ON to publish it to every visitor — visits, clicks, shares and reviews only. Searches, chat
                messages and sign-ins stay private either way.
              </p>
            </div>
            <button
              onClick={() => saveActivityFeed(!activityPublic)}
              aria-pressed={activityPublic}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${
                activityPublic ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
              }`}
            >
              {activityPublic ? 'PUBLIC' : 'ADMIN ONLY'}
            </button>
          </div>
          {activityMsg && <p className="text-xs font-semibold text-whatsapp-700">{activityMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">📴 Admin WhatsApp messages</h3>
              <p className="text-xs text-text-secondary mt-1">
                Turn OFF to stop every automatic WhatsApp message to admin numbers: verification
                notices, new-business alerts, forwarded registration cards and other admin alerts.
                This keeps your free Meta service messages for customers. Admin commands you send
                to the bot still get their reply.
              </p>
            </div>
            <button
              onClick={() => saveAdminAlerts(!adminAlerts)}
              aria-pressed={adminAlerts}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${
                adminAlerts ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
              }`}
            >
              {adminAlerts ? 'ON' : 'OFF'}
            </button>
          </div>
          {adminAlertsMsg && <p className="text-xs font-semibold text-whatsapp-700">{adminAlertsMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">🌐 Auto website at registration</h3>
              <p className="text-xs text-text-secondary mt-1">
                Turn ON if every new listing should get an automatic website and AI site copy
                when it registers. Turn OFF to save tokens: new listings get no website at
                first. You can still turn a website on for one listing later from its site
                editor when the owner needs it.
              </p>
            </div>
            <button
              onClick={() => saveAutoSite(!autoSite)}
              aria-pressed={autoSite}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${
                autoSite ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
              }`}
            >
              {autoSite ? 'ON' : 'OFF'}
            </button>
          </div>
          {autoSiteMsg && <p className="text-xs font-semibold text-whatsapp-700">{autoSiteMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">🚀 Launch reset</h3>
            <p className="text-xs text-text-secondary mt-1">
              {launchAt
                ? `The dashboard counts only what happened since ${new Date(launchAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. Earlier payments, subscriptions and activity are hidden, not deleted.`
                : 'The dashboard currently counts everything, including pre-launch tests. Start fresh so launch day is Day 1 — payments, subscriptions and activity before then drop out of the numbers while staying in the database.'}
            </p>
          </div>
          {launchConfirm ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-text-secondary">Start the dashboard from now?</span>
              <button onClick={() => launchAction('launch_reset')} className="h-9 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold">
                Yes, start fresh
              </button>
              <button onClick={() => setLaunchConfirm(false)} className="btn-secondary h-9 px-4 text-xs font-semibold">
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setLaunchConfirm(true)} className="btn-secondary h-9 px-4 text-xs font-semibold">
                {launchAt ? 'Move launch date to now' : 'Start fresh for launch'}
              </button>
              {launchAt && (
                <button onClick={() => launchAction('launch_clear')} className="h-9 px-4 rounded-xl border border-gray-200 text-xs font-semibold text-text-secondary">
                  Show full history again
                </button>
              )}
            </div>
          )}
          {launchMsg && <p className="text-xs font-semibold text-whatsapp-700">{launchMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">🔢 Reset business counts</h3>
            <p className="text-xs text-text-secondary mt-1">
              {countAt
                ? `Total businesses, verified, accounts and the category/city charts count only businesses registered since ${new Date(countAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. The live directory still shows everyone.`
                : 'Zero the inventory counters on the dashboard for launch day: total businesses, verified, accounts and the category/city charts start from the moment you reset. Nothing is deleted and the public directory keeps every listing. Needs your admin password.'}
            </p>
          </div>
          {countConfirm ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-text-secondary">
                Enter your admin password to confirm.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  value={countPassword}
                  onChange={e => setCountPassword(e.target.value)}
                  placeholder="Admin password"
                  autoComplete="current-password"
                  className="h-9 px-3 rounded-xl border border-gray-200 text-xs w-48"
                />
                <button
                  onClick={() => countAction(countMode === 'clear' ? 'launch_counts_clear' : 'launch_counts_reset')}
                  disabled={!countPassword}
                  className="h-9 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {countMode === 'clear' ? 'Show all businesses' : 'Reset counts'}
                </button>
                <button
                  onClick={() => {
                    setCountConfirm(false)
                    setCountPassword('')
                  }}
                  className="btn-secondary h-9 px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setCountMode('reset')
                  setCountConfirm(true)
                  setCountMsg('')
                }}
                className="btn-secondary h-9 px-4 text-xs font-semibold"
              >
                {countAt ? 'Reset counts again from now' : 'Reset counts for launch'}
              </button>
              {countAt && (
                <button
                  onClick={() => {
                    setCountMode('clear')
                    setCountConfirm(true)
                    setCountMsg('')
                  }}
                  className="h-9 px-4 rounded-xl border border-gray-200 text-xs font-semibold text-text-secondary"
                >
                  Show all businesses again
                </button>
              )}
            </div>
          )}
          {countMsg && <p className="text-xs font-semibold text-whatsapp-700">{countMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">🔑 Change admin password</h3>
            <p className="text-xs text-text-secondary mt-1">
              Update the shared admin password. You will need the current password to confirm. The new password
              takes effect immediately for the next login.
            </p>
          </div>
          <div className="space-y-2">
            <input
              type="password"
              value={pwdCurrent}
              onChange={e => setPwdCurrent(e.target.value)}
              placeholder="Current password"
              autoComplete="current-password"
              className="h-9 px-3 rounded-xl border border-gray-200 text-xs w-full max-w-xs"
            />
            <input
              type="password"
              value={pwdNew}
              onChange={e => setPwdNew(e.target.value)}
              placeholder="New password"
              autoComplete="new-password"
              className="h-9 px-3 rounded-xl border border-gray-200 text-xs w-full max-w-xs"
            />
            <input
              type="password"
              value={pwdConfirm}
              onChange={e => setPwdConfirm(e.target.value)}
              placeholder="Confirm new password"
              autoComplete="new-password"
              className="h-9 px-3 rounded-xl border border-gray-200 text-xs w-full max-w-xs"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={async () => {
                  if (pwdNew !== pwdConfirm) {
                    setPwdMsg('New passwords do not match')
                    return
                  }
                  if (pwdNew.length < 4) {
                    setPwdMsg('New password must be at least 4 characters')
                    return
                  }
                  setPwdBusy(true)
                  setPwdMsg('')
                  try {
                    const res = await adminFetch('/api/admin/reset-password', {
                      method: 'POST',
                      body: JSON.stringify({ currentPassword: pwdCurrent, newPassword: pwdNew }),
                    })
                    if (res.ok && res.data?.success) {
                      setPwdMsg('Password changed successfully')
                      setPwdCurrent('')
                      setPwdNew('')
                      setPwdConfirm('')
                    } else {
                      setPwdMsg(res.data?.error || 'Failed to change password')
                    }
                  } catch {
                    setPwdMsg('Network error')
                  }
                  setPwdBusy(false)
                }}
                disabled={pwdBusy || !pwdCurrent || !pwdNew || !pwdConfirm}
                className="h-9 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50"
              >
                {pwdBusy ? 'Changing…' : 'Change password'}
              </button>
            </div>
            {pwdMsg && <p className="text-xs font-semibold text-whatsapp-700">{pwdMsg}</p>}
          </div>
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">⏰ Reply-window alerts</h3>
              <p className="text-xs text-text-secondary mt-1">
                WhatsApp only allows a free reply within 24 hours of the customer's last message. Every admin
                number gets one warning before that window closes. Choose how many hours ahead it goes out, or
                turn the warnings off entirely.
              </p>
            </div>
            <button
              onClick={() => setWindowAlertEnabled(v => !v)}
              aria-pressed={windowAlertEnabled}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${
                windowAlertEnabled ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
              }`}
            >
              {windowAlertEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs">
              <span className="font-semibold text-text-secondary">Warn this many hours before it closes</span>
              <input
                type="number"
                min={1}
                max={12}
                step={1}
                value={windowAlertLead}
                onChange={e => setWindowAlertLead(Math.min(12, Math.max(1, Math.round(Number(e.target.value) || 1))))}
                className="mt-1 block w-24 h-9 px-2 rounded-lg border border-gray-200 text-xs"
              />
            </label>
            <button
              onClick={() => saveReplyWindowAlert(windowAlertEnabled)}
              className="btn-secondary h-9 px-4 text-xs font-semibold"
            >
              Save alert settings
            </button>
            {windowAlertMsg && <span className="text-xs font-semibold text-whatsapp-700">{windowAlertMsg}</span>}
          </div>
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">💤 Priority supplier switch</h3>
              <p className="text-xs text-text-secondary mt-1">
                When ON, matched needs are pushed to paying suppliers first (WhatsApp template, ~$0.005
                each). While OFF, channel posts + quote deep links do all distribution — free.
                Nothing else changes in the buyer flow either way.
              </p>
            </div>
            <button
              onClick={() => save(!enabled)}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${enabled ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'}`}
            >
              {enabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-text-secondary">Supplier plan price</span>
            <input
              value={price}
              onChange={e => setPrice(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400"
            />
          </label>
          <div className="flex items-center gap-2">
            <button onClick={() => save(enabled)} className="btn-secondary h-9 px-4 text-xs font-semibold">Save price</button>
            {msg && <span className="text-xs font-semibold text-whatsapp-700">{msg}</span>}
          </div>
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">👥 WhatsApp bot admins</h3>
            <p className="text-xs text-text-secondary mt-1">
              Extra admins can run bot commands from their phone: quotes / reopen / post, optin / optout,
              switch, channel, pending / verify, cast. Web edits here are owner-session only.
            </p>
          </div>
          <ul className="space-y-1.5">
            {root && (
              <li className="flex items-center justify-between text-sm">
                <span className="font-medium text-text-primary">{root}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-whatsapp-700">owner · permanent</span>
              </li>
            )}
            {allowlist.map(n => (
              <li key={n} className="flex items-center justify-between text-sm">
                <span className="font-medium text-text-primary">+{n}</span>
                <button
                  onClick={() => adminAction('admin_del', n)}
                  className="text-xs font-semibold text-text-secondary hover:text-red-600"
                >
                  Remove
                </button>
              </li>
            ))}
            {!root && !allowlist.length && (
              <li className="text-xs text-text-secondary">No admins yet — set ADMIN_WHATSAPP in the deployment env first.</li>
            )}
          </ul>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={newAdmin}
              onChange={e => setNewAdmin(e.target.value)}
              placeholder="2637… (full number)"
              inputMode="numeric"
              className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400"
            />
            <button
              onClick={() => adminAction('admin_add')}
              disabled={!newAdmin.trim()}
              className="h-10 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50"
            >
              Add admin
            </button>
          </div>
          {adminMsg && <p className="text-xs font-semibold text-whatsapp-700">{adminMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">🤝 Appointed agents</h3>
            <p className="text-xs text-text-secondary mt-1">
              Only numbers you add here are tagged as agents. Everyone else on the admin list is treated as an admin.
            </p>
          </div>
          <ul className="space-y-1.5">
            {agents.map(n => (
              <li key={n} className="flex items-center justify-between text-sm">
                <span className="font-medium text-text-primary">+{n}</span>
                <button onClick={() => agentAction('agent_del', n)} className="text-xs font-semibold text-text-secondary hover:text-red-600">Remove</button>
              </li>
            ))}
            {agents.length === 0 && <li className="text-xs text-text-secondary">No agents appointed yet.</li>}
          </ul>
          <div className="flex flex-col sm:flex-row gap-2">
            <input value={newAgent} onChange={e => setNewAgent(e.target.value)} placeholder="2637… (full number)" inputMode="numeric" className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400" />
            <button onClick={() => agentAction('agent_add')} disabled={!newAgent.trim()} className="h-10 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50">Appoint agent</button>
          </div>
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">📣 WhatsApp channel link</h3>
            <p className="text-xs text-text-secondary mt-1">
              Shown in welcome messages, help, menu and supplier pitches.{' '}
              {activeLink ? (
                <>Effective now: <b className="break-all">{activeLink}</b> <span className="whitespace-nowrap">({chSource}).</span></>
              ) : (
                <b>No channel link set — add a CHANNEL_LINK env or save an override here.</b>
              )}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={chInput}
              onChange={e => setChInput(e.target.value)}
              placeholder="https://whatsapp.com/channel/…"
              inputMode="url"
              className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400"
            />
            <button
              onClick={() => channelAction('channel_set')}
              disabled={!chInput.trim()}
              className="h-10 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50"
            >
              Save link
            </button>
            {chOverride && (
              <button
                onClick={() => channelAction('channel_clear')}
                className="h-10 px-4 rounded-xl bg-gray-100 text-text-secondary text-xs font-bold"
              >
                Clear override
              </button>
            )}
          </div>
          {chMsg && <p className="text-xs font-semibold text-whatsapp-700">{chMsg}</p>}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">🧪 Test the order alert</h3>
            <p className="text-xs text-text-secondary mt-1">
              Sends the approved “New order on WA Directory” Utility template (shop name + items) to one
              number, exactly as a shop receives it when an order is pushed from the bot or a website.
              No order is created.
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 text-xs ${
              templateHealth?.status === 'failed'
                ? 'border-red-200 bg-red-50'
                : templateHealth?.status === 'ok'
                  ? 'border-whatsapp-200 bg-whatsapp-50'
                  : 'border-gray-200/80 bg-gray-50'
            }`}
          >
            {templateHealth?.status === 'failed' ? (
              <>
                <p className="font-bold text-red-700">
                  ⚠️ The last order alert was refused ({shortWhen(templateHealth.lastFailAt)}).
                </p>
                <p className="mt-1 text-red-700">{templateHealth.lastError}</p>
                <p className="mt-1 text-text-secondary">
                  Orders are still filed, but shops get no alert until this is fixed. Admins are flagged
                  automatically — {templateHealth.flaggedCount} time{templateHealth.flaggedCount === 1 ? '' : 's'}
                  {templateHealth.flaggedAt ? `, last ${shortWhen(templateHealth.flaggedAt)}` : ''}.
                </p>
              </>
            ) : templateHealth?.status === 'ok' ? (
              <p className="font-semibold text-whatsapp-800">
                ✅ Template healthy — Meta accepted the last alert {shortWhen(templateHealth.lastOkAt)}
                {templateHealth.lastTo ? ` (+${templateHealth.lastTo})` : ''}.
              </p>
            ) : (
              <p className="text-text-secondary">
                No order alert has been sent since this check was added. Send a test, or wait for the first
                order — every bot and website alert updates this line.
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={testPhone}
              onChange={e => setTestPhone(e.target.value)}
              placeholder="0777240444 or 263777240444"
              inputMode="tel"
              className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400"
            />
            <button
              onClick={sendTestOrderTemplate}
              disabled={testBusy || !testPhone.trim()}
              className="h-10 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50"
            >
              {testBusy ? 'Sending…' : 'Send test alert'}
            </button>
          </div>
          {testMsg && (
            <p className={`text-xs font-semibold ${testMsg.startsWith('✅') ? 'text-whatsapp-700' : 'text-red-600'}`}>
              {testMsg}
            </p>
          )}
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">🌐 Website requests</h3>
              <p className="text-xs text-text-secondary mt-1">
                When someone asks the bot for a website, it answers from their listing: owners get their live
                site link, pending owners hear it comes with their listing, everyone else gets the listing pitch.
                Turn this off and the phrase is treated as an ordinary search again.
              </p>
            </div>
            <button
              onClick={() => saveWebsiteReply(!websiteEnabled)}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${
                websiteEnabled ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
              }`}
            >
              {websiteEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-text-secondary">
              Pitch for people with no listing (optional — leave empty for the built-in wording)
            </span>
            <textarea
              value={websitePitch}
              onChange={e => setWebsitePitch(e.target.value)}
              rows={4}
              maxLength={800}
              placeholder="Your website is included free when you list your business. It takes about 3 minutes…"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-whatsapp-400"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => saveWebsiteReply(websiteEnabled)} className="btn-secondary h-9 px-4 text-xs font-semibold">
              Save wording
            </button>
            {websiteMsg && <span className="text-xs font-semibold text-whatsapp-700">{websiteMsg}</span>}
          </div>
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">📨 Registration messages &amp; forwarding</h3>
            <p className="text-xs text-text-secondary mt-1">
              Nothing is charged for a listing, so every registration message is about the website link, the
              portal link and shop photos. This decides who gets what and when.
            </p>
          </div>

          <div className="rounded-xl border border-gray-200/80 p-3 space-y-2">
            <p className="text-xs font-semibold text-text-primary">
              Admin / agent registrations go to these numbers for forwarding
            </p>
            <p className="text-xs text-text-secondary">
              {routing.forwardTo.length === 0
                ? 'Empty — every admin number (owner line + bot admins) receives the owner message.'
                : 'The owner message is sent to these numbers only. The agent is told it went to admin.'}
            </p>
            <ul className="space-y-1.5">
              {routing.forwardTo.map(number => (
                <li key={number} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-text-primary">+{number}</span>
                  <button
                    onClick={() => removeForwardNumber(number)}
                    className="text-xs font-semibold text-text-secondary hover:text-red-600"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={newForward}
                onChange={e => setNewForward(e.target.value)}
                placeholder="2637… (full number)"
                inputMode="numeric"
                className="flex-1 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-whatsapp-400"
              />
              <button
                onClick={addForwardNumber}
                disabled={!newForward.trim() || routingBusy}
                className="h-10 px-4 rounded-xl bg-whatsapp-500 text-white text-xs font-bold disabled:opacity-50"
              >
                Add number
              </button>
            </div>
          </div>

          {([
            {
              key: 'forwardOnAdminAdd' as const,
              title: 'Admin/agent registration → send to admin for forwarding',
              hint: 'ON: the owner message lands on the admin numbers and the admin forwards it to the owner. OFF: the owner is messaged directly with their setup links.',
            },
            {
              key: 'agentReceipt' as const,
              title: 'Tell the agent it was sent to admin',
              hint: 'The agent gets only “the message has been sent to admin for forwarding” — never the owner\'s number.',
            },
            {
              key: 'confirmSelfRegistration' as const,
              title: 'Owner registered themselves → confirm straight away',
              hint: 'ON: the “submitted for review” message is sent as soon as they submit, with the website and portal links promised after approval.',
            },
          ]).map(row => (
            <div key={row.key} className="flex items-start justify-between gap-3 rounded-xl border border-gray-200/80 p-3">
              <div>
                <p className="text-xs font-semibold text-text-primary">{row.title}</p>
                <p className="text-xs text-text-secondary mt-1">{row.hint}</p>
              </div>
              <button
                onClick={() => toggleRouting(row.key)}
                aria-pressed={routing[row.key]}
                disabled={routingBusy}
                className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold disabled:opacity-60 ${
                  routing[row.key] ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
                }`}
              >
                {routing[row.key] ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
          {routingMsg && <p className="text-xs font-semibold text-whatsapp-700">{routingMsg}</p>}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-2 shadow-sm">
        <h3 className="text-sm font-bold text-text-primary">Environment</h3>
        <p className="text-xs text-text-secondary">
          ADMIN_WHATSAPP (digest commands + instant need copies): <b>{adminSet ? 'set ✅' : 'not set — add it to the deployment env'}</b>
        </p>
        <p className="text-xs text-text-secondary">
          WHATSAPP_BOT_NUMBER (wa.me deep links on channel posts and the bot line in owner messages):{' '}
          <b>{botNumber ? `+${botNumber} set ✅` : 'not set — add it to the deployment env; owner messages skip the bot line and quoted posts show a placeholder'}</b>
        </p>
      </div>

      {/* Prices and the on/off switch for charging live here, with the other
          portal settings, instead of a separate Revenue screen. */}
      <div className="pt-2">
        <AdminPricing />
      </div>

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">💳 Payment gateway &amp; pricing</h3>
              <p className="text-xs text-text-secondary mt-1">
                Toggle whether the bot asks for payment, and set the prices shown to customers. Changes apply
                to new payment prompts; existing pending payments keep their original amount.
              </p>
            </div>
            <button
              onClick={() => setPayEnabled(v => !v)}
              aria-pressed={payEnabled}
              className={`shrink-0 h-8 px-3 rounded-xl text-xs font-bold ${
                payEnabled ? 'bg-whatsapp-500 text-white' : 'bg-gray-100 text-text-secondary'
              }`}
            >
              {payEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-text-secondary mb-1">Business plans (USD)</p>
              {(['1m', '6m', '12m'] as const).map(k => (
                <label key={k} className="flex items-center justify-between text-xs py-1">
                  <span>{k}</span>
                  <input
                    type="number"
                    step="0.01"
                    value={payBusiness[k]}
                    onChange={e => setPayBusiness(b => ({ ...b, [k]: Number(e.target.value) || 0 }))}
                    className="w-24 h-8 px-2 rounded-lg border border-gray-200 text-xs"
                  />
                </label>
              ))}
            </div>
            <div>
              <p className="text-xs font-semibold text-text-secondary mb-1">Personal plans (USD)</p>
              {(['1m', '6m', '12m'] as const).map(k => (
                <label key={k} className="flex items-center justify-between text-xs py-1">
                  <span>{k}</span>
                  <input
                    type="number"
                    step="0.01"
                    value={payPersonal[k]}
                    onChange={e => setPayPersonal(b => ({ ...b, [k]: Number(e.target.value) || 0 }))}
                    className="w-24 h-8 px-2 rounded-lg border border-gray-200 text-xs"
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-xs">
              <span className="font-semibold text-text-secondary">Bid minimum (USD)</span>
              <input type="number" step="0.01" value={payBidMin} onChange={e => setPayBidMin(Number(e.target.value) || 0)} className="mt-1 w-full h-8 px-2 rounded-lg border border-gray-200 text-xs" />
            </label>
            <label className="text-xs">
              <span className="font-semibold text-text-secondary">Takeover multiplier</span>
              <input type="number" step="0.1" value={payBidTakeover} onChange={e => setPayBidTakeover(Number(e.target.value) || 1)} className="mt-1 w-full h-8 px-2 rounded-lg border border-gray-200 text-xs" />
            </label>
            <label className="text-xs">
              <span className="font-semibold text-text-secondary">Nationwide town fee (USD)</span>
              <input type="number" step="0.01" value={payBidNationwide} onChange={e => setPayBidNationwide(Number(e.target.value) || 0)} className="mt-1 w-full h-8 px-2 rounded-lg border border-gray-200 text-xs" />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={savePaymentSettings} disabled={payBusy} className="btn-secondary h-9 px-4 text-xs font-semibold disabled:opacity-50">
              {payBusy ? 'Saving…' : 'Save payment settings'}
            </button>
            {payMsg && <span className="text-xs font-semibold text-whatsapp-700">{payMsg}</span>}
          </div>
        </div>
      )}

      {!loading && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 space-y-3 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-text-primary">💬 Bot message overrides</h3>
            <p className="text-xs text-text-secondary mt-1">
              Override any bot message without touching code. Keys are message identifiers; values replace the
              default wording. Use the catalog (CHATBOT_MESSAGES.md) to find the keys. Stored as JSON.
            </p>
          </div>
          <textarea
            value={botMessagesText}
            onChange={e => setBotMessagesText(e.target.value)}
            rows={12}
            className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-mono outline-none focus:border-whatsapp-400"
          />
          <div className="flex items-center gap-2">
            <button onClick={saveBotMessages} className="btn-secondary h-9 px-4 text-xs font-semibold">Save overrides</button>
            {botMsgMsg && <span className="text-xs font-semibold text-whatsapp-700">{botMsgMsg}</span>}
          </div>
        </div>
      )}
    </div>
  )
}
