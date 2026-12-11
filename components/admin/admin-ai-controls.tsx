'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { adminFetch, AdminSectionHeader, ConfirmDialog } from './shared'
import { formatHarareDateTimeFull } from '@/lib/date-utils'

interface BotSettings {
  ai_global_paused: {
    paused: boolean
    reason?: string
    paused_at?: string
    paused_by?: string
  }
  ai_feature_controls: Record<string, {
    enabled: boolean
    daily_limit_per_biz?: number
    monthly_limit_per_biz?: number
  }>
  ai_usage_limits: {
    free: { daily_requests: number; daily_tokens: number; monthly_tokens: number }
    premium: { daily_requests: number; daily_tokens: number; monthly_tokens: number }
    admin: { daily_requests: number; daily_tokens: number; monthly_tokens: number }
  }
  ai_model_config: {
    default_model: string
    fallback_model: string
    allowed_models: string[]
  }
  ai_quota_alerts: {
    warning_threshold_pct: number
    critical_threshold_pct: number
    notified_at: string | null
  }
}

interface AiLimitStatus {
  quota_until: string
  budget: { allowed: boolean; spent: number; limit: number; resets_at: string }
  media_rate_limits: number
  ai_notices: number
  media_limit_per_hour: number
  media_window_hours: number
}

const FEATURES = [
  { key: 'registration_draft', label: 'Registration Draft', description: 'AI-assisted business registration from images' },
  { key: 'listing_draft', label: 'Listing Draft', description: 'AI product listing from product photos' },
  { key: 'search_expansion', label: 'Search Expansion', description: 'Query expansion for better search results' },
  { key: 'seo_blurb', label: 'SEO Blurb', description: 'SEO paragraph generation for business sites' },
  { key: 'intent_classification', label: 'Intent Classification', description: 'Mid-flow WhatsApp intent detection' },
  { key: 'vision_analysis', label: 'Vision Analysis', description: 'Generic image analysis (fallback)' },
]

const TIERS = ['free', 'premium', 'admin'] as const
type Tier = typeof TIERS[number]

const TIER_LABELS: Record<Tier, string> = { free: 'Free', premium: 'Premium', admin: 'Admin' }

type Section = 'features' | 'limits' | 'model' | 'alerts'

export default function AdminAiControls() {
  const router = useRouter()
  const [settings, setSettings] = useState<BotSettings | null>(null)
  const [features, setFeatures] = useState<BotSettings['ai_feature_controls']>({})
  const [limits, setLimits] = useState<BotSettings['ai_usage_limits'] | null>(null)
  const [model, setModel] = useState<BotSettings['ai_model_config'] | null>(null)
  const [allowedModelsText, setAllowedModelsText] = useState('')
  const [alerts, setAlerts] = useState<BotSettings['ai_quota_alerts'] | null>(null)
  const [status, setStatus] = useState<AiLimitStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [confirming, setConfirming] = useState<{ action: string; confirmLabel: string; onConfirm: () => void } | null>(null)

  useEffect(() => { load() }, [])

  function hydrate(data: BotSettings) {
    setSettings(data)
    setFeatures(data.ai_feature_controls || {})
    setLimits(data.ai_usage_limits)
    setModel(data.ai_model_config)
    setAllowedModelsText((data.ai_model_config?.allowed_models || []).join(', '))
    setAlerts(data.ai_quota_alerts)
  }

  async function load() {
    const [settingsRes, statusRes] = await Promise.all([
      adminFetch('/api/admin/bot-settings'),
      adminFetch('/api/admin/ai-limits'),
    ])
    if (!settingsRes.ok) {
      if (settingsRes.status === 401) router.push('/admin-login')
      return
    }
    hydrate(settingsRes.data)
    if (statusRes.ok) setStatus(statusRes.data)
    setLoading(false)
  }

  async function loadStatus() {
    const { ok, data } = await adminFetch('/api/admin/ai-limits')
    if (ok) setStatus(data)
  }

  function flash(text: string, error = false) {
    setMessage({ text, error })
    if (!error) setTimeout(() => setMessage(null), 4000)
  }

  /** PATCH the section, then re-read the server so the panel shows what was
   *  actually stored rather than what the form hoped it stored. */
  async function persist(section: Section | 'pause', payload: Record<string, unknown>) {
    setSaving(section)
    const { ok, data } = await adminFetch('/api/admin/bot-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
    if (!ok) {
      setSaving(null)
      flash(data?.error || 'Could not save changes', true)
      return
    }

    const fresh = await adminFetch('/api/admin/bot-settings')
    if (!fresh.ok) {
      setSaving(null)
      flash('Saved, but the reload failed. Refresh to confirm the new values.', true)
      return
    }

    const saved = fresh.data as BotSettings
    setSettings(saved)
    if (section === 'features') setFeatures(saved.ai_feature_controls || {})
    if (section === 'limits') setLimits(saved.ai_usage_limits)
    if (section === 'model') {
      setModel(saved.ai_model_config)
      setAllowedModelsText((saved.ai_model_config?.allowed_models || []).join(', '))
    }
    if (section === 'alerts') setAlerts(saved.ai_quota_alerts)
    if (section === 'pause') setFeatures(saved.ai_feature_controls || {})

    setSaving(null)
    flash('Saved — these limits are live now')
    loadStatus()
  }

  async function resetAllLimits() {
    setSaving('reset')
    const { ok, data } = await adminFetch('/api/admin/ai-limits', {
      method: 'POST',
      body: JSON.stringify({ action: 'reset_all' }),
    })
    setSaving(null)
    if (!ok) {
      flash(data?.error || 'Could not reset the AI limits', true)
      return
    }
    await loadStatus()
    const media = data?.cleared?.media_rate_limits ?? 0
    const notices = data?.cleared?.ai_notices ?? 0
    flash(`AI limits cleared: ${media} contact rate limit(s) and ${notices} notice cooldown(s) removed.`)
  }

  function requestConfirm(action: string, onConfirm: () => void, confirmLabel = 'Continue') {
    setConfirming({ action, confirmLabel, onConfirm })
  }

  function handleConfirm() {
    confirming?.onConfirm()
    setConfirming(null)
  }

  if (loading) {
    return <div className="space-y-4">{[1, 2, 3].map(i => <div key={i} className="skeleton h-48 w-full rounded-2xl" />)}</div>
  }
  if (!settings || !limits || !model || !alerts) return null

  const featureDirty = JSON.stringify(features) !== JSON.stringify(settings.ai_feature_controls || {})
  const limitsDirty = JSON.stringify(limits) !== JSON.stringify(settings.ai_usage_limits)
  const allowedModels = allowedModelsText.split(',').map(s => s.trim()).filter(Boolean)
  const modelDirty = JSON.stringify({ ...model, allowed_models: allowedModels }) !== JSON.stringify(settings.ai_model_config)
  const alertsDirty = JSON.stringify(alerts) !== JSON.stringify(settings.ai_quota_alerts)
  const quotaLocked = !!status?.quota_until && new Date(status.quota_until).getTime() > Date.now()

  function SaveBar({ section, dirty, onSave }: { section: Section; dirty: boolean; onSave: () => void }) {
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
        <p className={`text-[11px] ${dirty ? 'font-semibold text-amber-700' : 'text-text-secondary'}`}>
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </p>
        <button
          type="button"
          onClick={onSave}
          disabled={!dirty || saving !== null}
          className={`h-10 px-5 rounded-2xl text-sm font-semibold transition-all ${
            !dirty || saving !== null
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-whatsapp-500 hover:bg-whatsapp-600 text-white'
          }`}
        >
          {saving === section ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="AI Controls"
        subtitle="Global pause, feature toggles, usage limits, model config, and quota resets"
      />

      {message && (
        <p className={`text-xs border rounded-xl px-4 py-2.5 animate-fade-in ${
          message.error
            ? 'text-red-700 bg-red-50 border-red-200'
            : 'text-whatsapp-700 bg-whatsapp-50 border-whatsapp-200'
        }`}>
          {message.text}
        </p>
      )}

      {/* AI limit resets — the shared lock the bot quotes a time for */}
      <div className="neo-card p-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-text-primary">AI limit resets</h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Clears the shared AI lock and every contact&apos;s photo/voice rate limit so AI is tried again now. Spend history is kept.
              If Google&apos;s daily quota is truly used up, the next call re-locks it.
            </p>
          </div>
          <button
            type="button"
            onClick={() => requestConfirm(
              'Reset AI limits for everyone? The shared quota lock and every per-contact rate limit will be cleared, so AI works immediately.',
              resetAllLimits,
              'Reset all limits'
            )}
            disabled={saving === 'reset'}
            className={`h-10 px-5 rounded-2xl text-sm font-semibold transition-all ${
              saving === 'reset'
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-amber-500 hover:bg-amber-600 text-white'
            }`}
          >
            {saving === 'reset' ? 'Resetting...' : 'Reset all AI limits'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="rounded-xl border border-gray-200/80 bg-surface/50 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-text-secondary">Shared AI lock</p>
            <p className={`text-xs font-bold mt-0.5 ${quotaLocked || (status && !status.budget.allowed) ? 'text-red-600' : 'text-green-700'}`}>
              {quotaLocked && status?.quota_until
                ? `Locked until ${formatHarareDateTimeFull(status.quota_until)}`
                : status && !status.budget.allowed
                  ? 'Daily spend cap reached'
                  : 'Clear'}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200/80 bg-surface/50 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-text-secondary">Contacts at their rate limit</p>
            <p className="text-xs font-bold mt-0.5 text-text-primary">
              {status?.media_rate_limits ?? 0} contact{status?.media_rate_limits === 1 ? '' : 's'} blocked
              <span className="font-medium text-text-secondary"> ({status?.media_limit_per_hour ?? 30}/hour each)</span>
            </p>
          </div>
          <div className="rounded-xl border border-gray-200/80 bg-surface/50 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-text-secondary">Today&apos;s AI spend</p>
            <p className="text-xs font-bold mt-0.5 text-text-primary">
              {status?.budget && status.budget.limit > 0
                ? `$${status.budget.spent.toFixed(3)} of $${status.budget.limit.toFixed(2)}`
                : 'No spend cap'}
            </p>
          </div>
        </div>
        <p className="text-[11px] text-text-secondary mt-2">
          A single contact can be reset from their conversation in Chat: <span className="font-semibold">Reset AI rate limit</span>.
          The shared lock is one countdown for everybody, so use Reset all when it is wrong or stale. If the daily spend cap is reached,
          raise <span className="font-semibold">AI_DAILY_BUDGET_USD</span> in Vercel; resetting does not change that cap.
        </p>
      </div>

      {/* Global Pause */}
      <div className="neo-card p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-text-primary">Global AI Pause</h3>
            <p className="text-xs text-text-secondary mt-0.5">Instantly disable all Gemini API calls across all features and channels.</p>
          </div>
          <button
            onClick={() => requestConfirm(
              settings.ai_global_paused.paused ? 'Resume all AI features?' : 'Pause all AI features?',
              () => persist('pause', {
                ai_global_paused: {
                  paused: !settings.ai_global_paused.paused,
                  reason: settings.ai_global_paused.paused ? undefined : 'Manual pause via admin dashboard',
                  paused_at: settings.ai_global_paused.paused ? undefined : formatHarareDateTimeFull(new Date()),
                  paused_by: settings.ai_global_paused.paused ? undefined : 'admin',
                },
              }),
              settings.ai_global_paused.paused ? 'Resume AI' : 'Pause AI'
            )}
            disabled={saving === 'pause'}
            className={`h-10 px-5 rounded-2xl text-sm font-semibold transition-all ${
              settings.ai_global_paused.paused
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-whatsapp-500 hover:bg-whatsapp-600 text-white'
            } ${saving === 'pause' ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {saving === 'pause' ? 'Saving...' : settings.ai_global_paused.paused ? 'Resume All' : 'Pause All'}
          </button>
        </div>
        {settings.ai_global_paused.paused && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-xs text-red-700 font-medium">AI PAUSED</p>
            <p className="text-xs text-red-600 mt-0.5">{settings.ai_global_paused.reason || 'No reason provided'}</p>
            <p className="text-[11.5px] text-red-500 mt-1">Paused: {settings.ai_global_paused.paused_at ? formatHarareDateTimeFull(settings.ai_global_paused.paused_at) : 'Unknown'} by {settings.ai_global_paused.paused_by || 'unknown'}</p>
          </div>
        )}
      </div>

      {/* Feature Controls */}
      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary mb-3">Feature Toggles & Limits</h3>
        <div className="space-y-3">
          {FEATURES.map(feature => {
            const control = features[feature.key] || { enabled: true }
            return (
              <div key={feature.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-xl border border-gray-200/80 bg-surface/50">
                <div className="flex items-center gap-3 min-w-0">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={control.enabled}
                      onChange={e => setFeatures(prev => ({
                        ...prev,
                        [feature.key]: { ...control, enabled: e.target.checked },
                      }))}
                      className="sr-only peer"
                    />
                    <div className={`w-11 h-6 rounded-full border-2 transition-colors ${
                      control.enabled ? 'bg-whatsapp-500 border-whatsapp-500' : 'bg-gray-300 border-gray-300'
                    }`}>
                      <span className={`block w-5 h-5 rounded-full bg-white transform transition-transform ${
                        control.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </div>
                  </label>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary truncate">{feature.label}</p>
                    <p className="text-[11px] text-text-secondary truncate">{feature.description}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-text-secondary">Daily requests/biz:</label>
                    <input
                      type="number"
                      min="0"
                      value={control.daily_limit_per_biz ?? ''}
                      onChange={e => setFeatures(prev => ({
                        ...prev,
                        [feature.key]: { ...control, daily_limit_per_biz: e.target.value ? parseInt(e.target.value) : undefined },
                      }))}
                      disabled={!control.enabled}
                      className="input-field text-sm w-20"
                      placeholder="∞"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-text-secondary">Monthly requests/biz:</label>
                    <input
                      type="number"
                      min="0"
                      value={control.monthly_limit_per_biz ?? ''}
                      onChange={e => setFeatures(prev => ({
                        ...prev,
                        [feature.key]: { ...control, monthly_limit_per_biz: e.target.value ? parseInt(e.target.value) : undefined },
                      }))}
                      disabled={!control.enabled}
                      className="input-field text-sm w-20"
                      placeholder="∞"
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <p className="text-[11px] text-text-secondary mt-2">Leave a box empty or 0 for unlimited. Limits are requests per business, counted in Harare time.</p>
        <SaveBar section="features" dirty={featureDirty} onSave={() => persist('features', { ai_feature_controls: features })} />
      </div>

      {/* Usage Limits by Tier */}
      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary mb-3">Usage Limits by Tier</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-text-secondary border-b border-gray-200">
                <th className="py-2 pr-4 font-semibold">Tier</th>
                <th className="py-2 pr-4 font-semibold text-right">Daily Requests</th>
                <th className="py-2 pr-4 font-semibold text-right">Daily Tokens</th>
                <th className="py-2 pr-4 font-semibold text-right">Monthly Tokens</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map(tier => {
                const row = limits[tier] || { daily_requests: 0, daily_tokens: 0, monthly_tokens: 0 }
                return (
                  <tr key={tier} className="border-b border-gray-100 last:border-0">
                    <td className="py-3 pr-4 font-medium text-text-primary">{TIER_LABELS[tier]}</td>
                    <td className="py-3 pr-4 text-right">
                      <input
                        type="number"
                        min="0"
                        value={row.daily_requests}
                        onChange={e => setLimits(prev => prev ? {
                          ...prev,
                          [tier]: { ...row, daily_requests: parseInt(e.target.value) || 0 },
                        } : prev)}
                        className="input-field text-sm w-24 text-right"
                      />
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <input
                        type="number"
                        min="0"
                        value={row.daily_tokens}
                        onChange={e => setLimits(prev => prev ? {
                          ...prev,
                          [tier]: { ...row, daily_tokens: parseInt(e.target.value) || 0 },
                        } : prev)}
                        className="input-field text-sm w-28 text-right"
                      />
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <input
                        type="number"
                        min="0"
                        value={row.monthly_tokens}
                        onChange={e => setLimits(prev => prev ? {
                          ...prev,
                          [tier]: { ...row, monthly_tokens: parseInt(e.target.value) || 0 },
                        } : prev)}
                        className="input-field text-sm w-28 text-right"
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-text-secondary mt-2">Set to 0 for unlimited. Limits are enforced per business per day/month.</p>
        <SaveBar section="limits" dirty={limitsDirty} onSave={() => persist('limits', { ai_usage_limits: limits })} />
      </div>

      {/* Model Configuration */}
      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary mb-3">Model Configuration</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">Default Model</label>
            <select
              value={model.default_model}
              onChange={e => setModel(prev => prev ? { ...prev, default_model: e.target.value } : prev)}
              className="input-field text-sm w-full"
            >
              <option value="gemini-3.8-flash">gemini-3.8-flash (Photos, voice)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Page copy, cheaper)</option>
              <option value="gemini-3.6-flash">gemini-3.6-flash</option>
              <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">Fallback Model</label>
            <select
              value={model.fallback_model}
              onChange={e => setModel(prev => prev ? { ...prev, fallback_model: e.target.value } : prev)}
              className="input-field text-sm w-full"
            >
              <option value="gemini-3.8-flash">gemini-3.8-flash</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
              <option value="gemini-3.6-flash">gemini-3.6-flash</option>
              <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">Allowed Models (comma-separated)</label>
            <input
              type="text"
              value={allowedModelsText}
              onChange={e => setAllowedModelsText(e.target.value)}
              className="input-field text-sm w-full"
              placeholder="gemini-3.8-flash, gemini-3.5-flash-lite"
            />
          </div>
        </div>
        <SaveBar
          section="model"
          dirty={modelDirty}
          onSave={() => persist('model', { ai_model_config: { ...model, allowed_models: allowedModels } })}
        />
      </div>

      {/* Quota Alerts */}
      <div className="neo-card p-4">
        <h3 className="text-sm font-bold text-text-primary mb-3">Quota Alerts</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">Warning Threshold (%)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={alerts.warning_threshold_pct}
              onChange={e => setAlerts(prev => prev ? { ...prev, warning_threshold_pct: parseInt(e.target.value) || 80 } : prev)}
              className="input-field text-sm w-full"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">Critical Threshold (%)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={alerts.critical_threshold_pct}
              onChange={e => setAlerts(prev => prev ? { ...prev, critical_threshold_pct: parseInt(e.target.value) || 95 } : prev)}
              className="input-field text-sm w-full"
            />
          </div>
          <div className="flex items-end">
            <p className="text-[11px] text-text-secondary">
              Last notified: {alerts.notified_at ? formatHarareDateTimeFull(alerts.notified_at) : 'Never'}
            </p>
          </div>
        </div>
        <p className="text-[11px] text-text-secondary mt-2">Alerts are sent to ADMIN_WHATSAPP when estimated daily cost exceeds thresholds.</p>
        <SaveBar section="alerts" dirty={alertsDirty} onSave={() => persist('alerts', { ai_quota_alerts: alerts })} />
      </div>

      {/* Confirmation Dialog */}
      {confirming && (
        <ConfirmDialog
          message={`${confirming.action}`}
          confirmLabel={confirming.confirmLabel}
          onConfirm={handleConfirm}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  )
}
