'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { adminFetch, AdminSectionHeader } from './shared'
import { formatHarareDateTime } from '@/lib/date-utils'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts'

interface Member {
  phone: string
  name: string
  superAdmin: boolean
  unattributed: boolean
  businesses: number
  verified: number
  live: number
  verifications: number
  edits: number
  replies: number
  otherActions: number
  totalActions: number
  lastActive: string
}

interface TeamData {
  days: number
  attributionReady: boolean
  totals: {
    businesses: number
    selfRegistered: number
    unattributed: number
    members: number
    actions: number
  }
  members: Member[]
  daily: { date: string; businesses: number; self: number }[]
}

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '1 year' },
  { days: 0, label: 'All time' },
]

// The name column already falls back to the phone number, so the second line
// only adds what the name does not say: the number, or the role.
function memberSubline(row: Member): string {
  if (row.unattributed) return 'No operator was picked'
  const parts: string[] = []
  const phone = `+${row.phone}`
  if (row.name !== phone) parts.push(phone)
  if (row.superAdmin && row.name !== 'Super admin') parts.push('Super admin')
  return parts.length ? parts.join(' · ') : '—'
}

function ChartCard({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="neo-card p-4">
      <h3 className="text-sm font-bold text-text-primary">{title}</h3>
      {hint && <p className="text-[11px] text-text-secondary mt-0.5 mb-2">{hint}</p>}
      <div className={hint ? '' : 'mt-3'}>{children}</div>
    </div>
  )
}

export default function AdminTeam() {
  const router = useRouter()
  const [data, setData] = useState<TeamData | null>(null)
  const [days, setDays] = useState(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    adminFetch(`/api/admin/team-stats?days=${days}`).then(({ ok, status, data }) => {
      if (!alive) return
      if (!ok) {
        if (status === 401) router.push('/admin-login')
        else setError(data?.error || 'Could not load team stats')
        setLoading(false)
        return
      }
      setError('')
      setData(data as TeamData)
      setLoading(false)
    })
    return () => { alive = false }
  }, [days, router])

  const members = data?.members || []
  const chartMembers = members.filter(m => m.businesses > 0).slice(0, 10)
  const hasNumbers = chartMembers.length > 0

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Team contributions"
        subtitle="What each number registers and verifies. Numbers are matched to the admin who was signed in when the listing was added."
        action={
          <div className="flex flex-wrap gap-1.5">
            {RANGES.map(range => (
              <button
                key={range.days}
                type="button"
                onClick={() => setDays(range.days)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  days === range.days
                    ? 'bg-whatsapp-500 text-white'
                    : 'bg-surface text-text-secondary hover:text-text-primary'
                }`}
                aria-pressed={days === range.days}
              >
                {range.label}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</p>
      )}

      {data && !data.attributionReady && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Attribution is not stored in this environment yet. Run migration 048 so new registrations are credited
          to the member who added them — until then every listing is counted as self-registered.
        </p>
      )}

      {loading && !data ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-40 w-full rounded-2xl" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="neo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Businesses added</p>
              <p className="mt-1 text-2xl font-extrabold text-text-primary">{data?.totals.businesses || 0}</p>
            </div>
            <div className="neo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">By members</p>
              <p className="mt-1 text-2xl font-extrabold text-whatsapp-600">
                {(data?.totals.businesses || 0) - (data?.totals.selfRegistered || 0) - (data?.totals.unattributed || 0)}
              </p>
              <p className="mt-0.5 text-[10px] text-text-secondary">{data?.totals.members || 0} contributing numbers</p>
            </div>
            <div className="neo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Self-registered</p>
              <p className="mt-1 text-2xl font-extrabold text-blue-600">{data?.totals.selfRegistered || 0}</p>
              <p className="mt-0.5 text-[10px] text-text-secondary">Owners who signed up themselves</p>
              {!!data?.totals.unattributed && (
                <p className="mt-0.5 text-[10px] text-amber-700">{data.totals.unattributed} from before tracking</p>
              )}
            </div>
            <div className="neo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Admin actions</p>
              <p className="mt-1 text-2xl font-extrabold text-purple-600">{data?.totals.actions || 0}</p>
              <p className="mt-0.5 text-[10px] text-text-secondary">Verifications, edits and replies</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartCard title="Businesses per member" hint="Registrations credited to each number in this period.">
              {hasNumbers ? (
                <ResponsiveContainer width="100%" height={Math.max(220, chartMembers.length * 42)}>
                  <BarChart data={chartMembers} layout="vertical" margin={{ left: 8, right: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="businesses" name="Added" fill="#25D366" radius={[0, 6, 6, 0]} />
                    <Bar dataKey="verified" name="Verified" fill="#128C7E" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-10 text-center text-xs text-text-secondary">
                  No member-attributed registrations in this period yet.
                </p>
              )}
            </ChartCard>

            <ChartCard title="Daily registrations" hint="Everything added to the directory, split by who added it.">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={data?.daily || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => d.slice(5)} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Area type="monotone" dataKey="businesses" name="Added" stackId="1" stroke="#25D366" fill="#25D366" fillOpacity={0.25} />
                  <Area type="monotone" dataKey="self" name="Self-registered" stackId="1" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="neo-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-text-secondary">
                    <th className="px-4 py-2.5 font-semibold">Member</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Added</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Verified</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Live</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Verify actions</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Edits</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Replies</th>
                    <th className="px-4 py-2.5 font-semibold">Last active</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map(row => (
                    <tr key={row.phone || 'unattributed'} className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-text-primary">{row.name}</p>
                        <p className="text-[10.5px] text-text-secondary">{memberSubline(row)}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-text-primary tabular-nums">{row.businesses}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-text-secondary">{row.verified}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-text-secondary">{row.live}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-text-secondary">{row.verifications}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-text-secondary">{row.edits}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-text-secondary">{row.replies}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {row.lastActive ? formatHarareDateTime(row.lastActive) : '—'}
                      </td>
                    </tr>
                  ))}
                  {members.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-text-secondary">
                        No members on the allowlist yet. Add operator numbers in Settings to start tracking.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="border-t border-gray-100 px-4 py-2.5 text-[11px] text-text-secondary">
              Registrations added before attribution was tracked count as not attributed, not as member
              contributions. Pick “Acting as” before adding a business so it is credited to the right number.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
