'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { categories as staticCategories } from '@/data/categories'
import { zimbabweCities } from '@/data/zimbabwe-locations'
import MultiSearchSelect from '@/components/multi-search-select'
import CityPicker from '@/components/city-picker'
import { AdminSectionHeader, adminFetch } from './shared'

// Admin mass upload: paste many businesses at once, then review the queue one
// entry at a time against a live preview of the listing the customer will see.
//
// Nothing is published by the paste itself — the Approve button is the only
// step that writes a listing and messages the owner, so a typo in a bulk list
// never reaches a customer or a stranger's phone.

interface QueueItem {
  id: string
  batch_id: string
  status: 'pending' | 'approved' | 'skipped'
  name: string
  phone: string
  owner_phone: string
  voice_phone: string
  whatsapp_username: string
  categories: string[] | null
  city: string
  area: string
  bio: string
  price_range: string
  address: string
  // Only present when the paste (or the reviewer) supplied one.
  email: string
  website: string
  website_short_url: string
  logo_url: string
  images: string[] | null
  source_text: string
  parse_note: string
  business_id: string | null
  owner_notified: boolean
  notify_detail: string
  reviewed_by: string
  reviewed_at: string | null
  created_at: string
}

interface Draft {
  name: string
  phone: string
  owner_phone: string
  voice_phone: string
  whatsapp_username: string
  categories: string[]
  city: string
  area: string
  bio: string
  price_range: string
  address: string
  // Only present when the paste (or the reviewer) supplied one.
  email: string
  website: string
  website_short_url: string
  logo_url: string
  images: string[]
  // Photos named here become shop products on approval; empty names stay as
  // gallery images.
  products: { image_url: string; name: string; price: string }[]
  // Optional organisation setup: this entry becomes the HQ and each picked
  // city gets a branch listing with the same number and details.
  makeOrg: boolean
  orgName: string
  branchCities: string[]
}

interface Counts {
  pending: number
  approved: number
  skipped: number
}

interface DuplicateHit {
  id: string
  name: string
  slug: string | null
  phone: string
  city: string | null
  added_by_name?: string
}

const EXAMPLE = `Harare Solar Solutions
Phone: +263 77 123 4567
Owner: +263 77 123 4567
Category: Electrician
City: Harare
Area: Borrowdale
Bio: Solar panels, inverters and borehole pumps, installed and repaired.
Website: haresolar.co.zw

---

Mai Chido Cakes, 0772 555 111, Baker, Bulawayo, Nkulumane, Cakes and bread baked to order.`

function draftFrom(item: QueueItem): Draft {
  return {
    name: item.name || '',
    phone: item.phone || '',
    owner_phone: item.owner_phone || '',
    voice_phone: item.voice_phone || '',
    whatsapp_username: item.whatsapp_username || '',
    categories: Array.isArray(item.categories) ? item.categories : [],
    city: item.city || '',
    area: item.area || '',
    bio: item.bio || '',
    price_range: item.price_range || '',
    address: item.address || '',
    email: item.email || '',
    website: item.website || '',
    website_short_url: item.website_short_url || '',
    logo_url: item.logo_url || '',
    images: Array.isArray(item.images) ? item.images : [],
    products: [],
    makeOrg: false,
    orgName: '',
    branchCities: [],
  }
}

function digits(value: string): string {
  return String(value || '').replace(/\D/g, '')
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Africa/Harare',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-whatsapp-100 text-whatsapp-800',
  skipped: 'bg-gray-100 text-gray-600',
}

export default function AdminUploads() {
  const router = useRouter()
  const [items, setItems] = useState<QueueItem[]>([])
  const [counts, setCounts] = useState<Counts>({ pending: 0, approved: 0, skipped: 0 })
  const [categoryOptions, setCategoryOptions] = useState<{ value: string; label: string }[]>(
    staticCategories.map(c => ({ value: c.name, label: `${c.icon} ${c.name}` }))
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const [text, setText] = useState('')
  const [parsing, setParsing] = useState(false)

  const [filter, setFilter] = useState<'pending' | 'approved' | 'skipped' | 'all'>('pending')
  const [reviewId, setReviewId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [notifyOwner, setNotifyOwner] = useState(true)
  const [saving, setSaving] = useState(false)
  const [approving, setApproving] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [actionError, setActionError] = useState('')
  const [duplicates, setDuplicates] = useState<DuplicateHit[]>([])
  const [dupeChecking, setDupeChecking] = useState(false)

  async function load(): Promise<QueueItem[]> {
    const { ok, status, data } = await adminFetch('/api/admin/uploads')
    setLoading(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setError(data?.error || 'Could not load the upload queue.')
      return []
    }
    setError('')
    const next = Array.isArray(data?.items) ? (data.items as QueueItem[]) : []
    setItems(next)
    setCounts({
      pending: Number(data?.counts?.pending) || 0,
      approved: Number(data?.counts?.approved) || 0,
      skipped: Number(data?.counts?.skipped) || 0,
    })
    if (Array.isArray(data?.categories) && data.categories.length) {
      setCategoryOptions(data.categories as { value: string; label: string }[])
    }
    return next
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(''), 5200)
    return () => clearTimeout(timer)
  }, [note])

  // The number is the one field that can make an approval impossible, so it is
  // checked as the reviewer types — the same probe the Add Business form uses.
  useEffect(() => {
    if (!reviewId || !draft) {
      setDuplicates([])
      return
    }
    const phone = draft.phone.trim()
    const owner = draft.owner_phone.trim()
    if (digits(phone).length < 9 && digits(owner).length < 9) {
      setDuplicates([])
      return
    }
    let alive = true
    setDupeChecking(true)
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams()
        if (digits(phone).length >= 9) params.set('phone', phone)
        if (digits(owner).length >= 9) params.set('owner', owner)
        const res = await fetch(`/api/admin/duplicate-check?${params.toString()}`, { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (alive) setDuplicates(Array.isArray(data.duplicates) ? data.duplicates : [])
      } catch {
        if (alive) setDuplicates([])
      } finally {
        if (alive) setDupeChecking(false)
      }
    }, 450)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [reviewId, draft?.phone, draft?.owner_phone])

  const visible = useMemo(() => {
    const list = filter === 'all' ? items : items.filter(item => item.status === filter)
    // Pending work first, oldest paste first: that is the order it was entered.
    return [...list].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'pending' ? -1 : b.status === 'pending' ? 1 : 0
      return a.created_at.localeCompare(b.created_at)
    })
  }, [items, filter])

  const pendingItems = useMemo(
    () => items.filter(item => item.status === 'pending').sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [items]
  )

  const reviewIndex = reviewId ? pendingItems.findIndex(item => item.id === reviewId) : -1

  function openItem(item: QueueItem) {
    setReviewId(item.id)
    setDraft(draftFrom(item))
    setActionError('')
    setDuplicates([])
    setNotifyOwner(true)
  }

  function closeReview() {
    setReviewId(null)
    setDraft(null)
    setActionError('')
  }

  function step(direction: 1 | -1) {
    if (!reviewId) return
    const index = pendingItems.findIndex(item => item.id === reviewId)
    const next = pendingItems[index + direction]
    if (next) openItem(next)
  }

  async function queuePaste() {
    if (!text.trim() || parsing) return
    setParsing(true)
    const { ok, status, data } = await adminFetch('/api/admin/uploads', {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
    setParsing(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setError(data?.error || 'Could not read that text.')
      return
    }
    setError('')
    setText('')
    setNote(`Queued ${data?.added ?? 0} business${data?.added === 1 ? '' : 'es'} for review.`)
    const next = await load()
    const first = next.find(item => item.status === 'pending')
    if (first) openItem(first)
    else setFilter('pending')
  }

  async function saveDraft(): Promise<boolean> {
    if (!reviewId || !draft) return false
    setSaving(true)
    setActionError('')
    const { ok, status, data } = await adminFetch(`/api/admin/uploads/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'save', ...draft }),
    })
    setSaving(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setActionError(data?.error || 'Could not save this entry.')
      return false
    }
    setNote('Changes saved.')
    await load()
    return true
  }

  async function approve() {
    if (!reviewId || !draft || approving) return
    setApproving(true)
    setActionError('')
    const { ok, status, data } = await adminFetch(`/api/admin/uploads/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'approve', notifyOwner, ...draft }),
    })
    setApproving(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      if (Array.isArray(data?.duplicates)) setDuplicates(data.duplicates as DuplicateHit[])
      setActionError(data?.error || 'Could not approve this entry.')
      return
    }
    const name = draft.name
    const productsCreated = Number(data?.products_created) || 0
    closeReview()
    setNote(
      `Approved ${name}${productsCreated ? ` with ${productsCreated} product${productsCreated === 1 ? '' : 's'}` : ''}. ${
        data?.notify_detail || ''
      }${data?.org_created ? ` Organization created with ${Number(data?.branches_created) || 0} branch${Number(data?.branches_created) === 1 ? '' : 'es'}.` : ''}${
        data?.org_error ? ` Organization error: ${data.org_error}` : ''
      }`.trim()
    )
    const next = await load()
    const remaining = next.filter(item => item.status === 'pending')
    if (remaining.length) {
      setFilter('pending')
      openItem(remaining[0])
    }
  }

  async function skip() {
    if (!reviewId || skipping) return
    setSkipping(true)
    setActionError('')
    const { ok, status, data } = await adminFetch(`/api/admin/uploads/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'skip' }),
    })
    setSkipping(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setActionError(data?.error || 'Could not skip this entry.')
      return
    }
    closeReview()
    setNote('Entry skipped — nothing was published.')
    const next = await load()
    const remaining = next.filter(item => item.status === 'pending')
    if (remaining.length) openItem(remaining[0])
  }

  async function restore(item: QueueItem) {
    const { ok, status, data } = await adminFetch(`/api/admin/uploads/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'restore' }),
    })
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setError(data?.error || 'Could not restore that entry.')
      return
    }
    setNote(`${item.name || 'Entry'} put back in the queue.`)
    await load()
  }

  async function uploadImages(files: FileList | null) {
    if (!files || !files.length || !draft) return
    setUploading(true)
    setActionError('')
    const additions: string[] = []
    for (const file of Array.from(files).slice(0, 8)) {
      if (!file.type.startsWith('image/')) continue
      const form = new FormData()
      form.append('file', file)
      try {
        const res = await fetch('/api/upload', { method: 'POST', body: form })
        const data = await res.json().catch(() => ({}))
        if (res.ok && data?.url) additions.push(String(data.url))
        else setActionError(data?.error || 'One image could not be uploaded.')
      } catch {
        setActionError('One image could not be uploaded.')
      }
    }
    setUploading(false)
    if (!additions.length) return
    setDraft(current => {
      if (!current) return current
      const images = [...current.images]
      for (const url of additions) if (!images.includes(url)) images.push(url)
      return {
        ...current,
        images: images.slice(0, 8),
        logo_url: current.logo_url || images[0] || '',
      }
    })
  }

  function removeImage(url: string) {
    setDraft(current => {
      if (!current) return current
      const images = current.images.filter(image => image !== url)
      return {
        ...current,
        images,
        logo_url: current.logo_url === url ? images[0] || '' : current.logo_url,
        products: current.products.filter(product => product.image_url !== url),
      }
    })
  }

  function setProductFor(imageUrl: string, patch: { name?: string; price?: string }) {
    setDraft(current => {
      if (!current) return current
      const existing =
        current.products.find(product => product.image_url === imageUrl) || {
          image_url: imageUrl,
          name: '',
          price: '',
        }
      const next = { ...existing, ...patch }
      const rest = current.products.filter(product => product.image_url !== imageUrl)
      // Keep the row while either field has text, so a price typed before the
      // name is not lost.
      return {
        ...current,
        products: next.name.trim() || next.price.trim() ? [...rest, next] : rest,
      }
    })
  }

  function handleRequestCategory(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    setCategoryOptions(previous =>
      previous.some(option => option.value.toLowerCase() === trimmed.toLowerCase())
        ? previous
        : [...previous, { value: trimmed, label: trimmed }]
    )
    setDraft(current => {
      if (!current) return current
      if (current.categories.some(category => category.toLowerCase() === trimmed.toLowerCase())) return current
      return { ...current, categories: [...current.categories, trimmed] }
    })
    // Persist the new category so it exists in the directory's category list,
    // not just on this entry. A failure here leaves the local selection in
    // place so the review can still be completed.
    void (async () => {
      try {
        await adminFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify({ names: [trimmed] }),
        })
      } catch {
        // Best-effort: the entry keeps the typed category either way.
      }
    })()
  }

  const canApprove =
    Boolean(draft) &&
    Boolean(draft?.name.trim()) &&
    digits(draft?.phone || '').length >= 9 &&
    (draft?.categories.length || 0) > 0 &&
    duplicates.length === 0 &&
    !dupeChecking

  const reviewItem = items.find(item => item.id === reviewId) || null

  return (
    <div className="space-y-5">
      <AdminSectionHeader
        title="Mass upload"
        subtitle={`${counts.pending} waiting for review · ${counts.approved} approved · ${counts.skipped} skipped. Nothing is published or messaged until you approve an entry.`}
        action={
          counts.pending > 0 ? (
            <button
              type="button"
              onClick={() => {
                setFilter('pending')
                const first = pendingItems[0]
                if (first) openItem(first)
              }}
              className="btn-primary h-10 px-4 text-xs font-semibold"
            >
              Review {counts.pending} pending
            </button>
          ) : undefined
        }
      />

      {note && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 rounded-2xl bg-gray-900 px-4 py-2.5 text-center text-xs font-semibold text-white shadow-2xl animate-slide-up"
        >
          {note}
        </div>
      )}

      {/* Paste panel */}
      <div className="neo-card p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-text-primary">Paste the list</h3>
          <p className="mt-0.5 text-[11px] text-text-secondary">
            One business per block. Separate entries with a blank line or <code className="rounded bg-surface px-1">---</code>.
            Labelled lines (<span className="font-semibold">Phone:</span>, <span className="font-semibold">Category:</span>,{' '}
            <span className="font-semibold">City:</span>, <span className="font-semibold">Bio:</span>) are read automatically;
            a one-line entry also works as <span className="font-semibold">Name, Phone, Category, City, Area, Bio</span>.
            A Phone line with several numbers keeps the first as the main number and the next as the calls line;
            empty fields are ignored.
          </p>
        </div>
        <textarea
          value={text}
          onChange={event => setText(event.target.value)}
          rows={9}
          spellCheck={false}
          placeholder={EXAMPLE}
          className="input-field w-full resize-y font-mono text-[12px] leading-relaxed"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-text-secondary">
            Photos are added per entry during review, so each shop gets the right image.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setText(EXAMPLE)}
              className="btn-secondary h-9 px-3 text-[11px] font-semibold"
            >
              Use example
            </button>
            <button
              type="button"
              onClick={queuePaste}
              disabled={parsing || !text.trim()}
              className="btn-primary h-9 px-4 text-[11px] font-semibold"
            >
              {parsing ? 'Reading…' : 'Add to review queue'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">{error}</p>
      )}

      {/* Queue */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['pending', `Pending${counts.pending ? ` · ${counts.pending}` : ''}`],
            ['approved', `Approved${counts.approved ? ` · ${counts.approved}` : ''}`],
            ['skipped', `Skipped${counts.skipped ? ` · ${counts.skipped}` : ''}`],
            ['all', 'All'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition-all ${
              filter === value
                ? 'bg-gray-900 text-white'
                : 'border border-gray-200/80 bg-white text-text-secondary hover:bg-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="neo-card p-10 text-center">
          <h3 className="text-base font-bold text-text-primary mb-1">
            {filter === 'pending' ? 'The review queue is empty' : 'Nothing in this filter'}
          </h3>
          <p className="mx-auto max-w-md text-xs text-text-secondary">
            Paste a list above and each business becomes a pending entry. You open them one by one, fix anything the
            parser could not read, and approve only the ones that are correct.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map(item => (
            <div key={item.id} className="neo-card p-3.5 sm:p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-surface text-sm font-bold text-text-secondary ring-1 ring-gray-200">
                  {item.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.logo_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (item.name || '?').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        STATUS_STYLES[item.status] || 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="truncate text-sm font-bold text-text-primary">{item.name || 'Untitled entry'}</span>
                    {item.phone && <span className="text-[11px] text-text-secondary">{item.phone}</span>}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-text-secondary">
                    {[item.city, (item.categories || []).join(', ')].filter(Boolean).join(' · ') || 'No city or category yet'}
                    {' · '}
                    pasted {fmtDate(item.created_at)}
                  </p>
                  {item.status === 'pending' && item.parse_note && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">Needs: {item.parse_note}</p>
                  )}
                  {item.status === 'approved' && (
                    <p className="mt-1 text-[11px] text-text-secondary">
                      {item.owner_notified
                        ? item.notify_detail.startsWith('Owner message sent to')
                          ? '✓ Owner message forwarded to admin'
                          : '✓ Owner message sent'
                        : 'Owner not messaged'}{' '}
                      — {item.notify_detail || 'no detail'}
                    </p>
                  )}
                  {item.status === 'skipped' && item.reviewed_at && (
                    <p className="mt-1 text-[11px] text-text-secondary">Skipped {fmtDate(item.reviewed_at)} — not published.</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.status === 'approved' && item.business_id && (
                    <a
                      href={`/business/${item.business_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-whatsapp-700 hover:underline"
                    >
                      Open listing ↗
                    </a>
                  )}
                  {item.status === 'skipped' ? (
                    <button
                      type="button"
                      onClick={() => restore(item)}
                      className="btn-secondary h-8 px-3 text-[11px] font-semibold"
                    >
                      Restore
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openItem(item)}
                      className="btn-secondary h-8 px-3 text-[11px] font-semibold"
                    >
                      {item.status === 'pending' ? 'Review' : 'View'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* One-by-one reviewer */}
      {reviewId && draft && reviewItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 px-2 py-4 backdrop-blur-sm animate-fade-in sm:px-4">
          <div className="mx-auto w-full max-w-6xl overflow-hidden rounded-3xl border border-white bg-white/95 shadow-2xl backdrop-blur-xl animate-slide-up">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-text-primary">
                  Review {reviewIndex >= 0 ? `${reviewIndex + 1} of ${pendingItems.length}` : 'entry'}
                </h3>
                <p className="text-[11px] text-text-secondary">
                  {reviewItem.status === 'pending'
                    ? 'Approve publishes the listing and messages the owner.'
                    : `This entry is ${reviewItem.status}. You can still correct the stored details.`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  disabled={reviewIndex <= 0}
                  className="btn-secondary h-8 px-2.5 text-[11px] font-semibold disabled:opacity-40"
                  aria-label="Previous pending entry"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  disabled={reviewIndex < 0 || reviewIndex >= pendingItems.length - 1}
                  className="btn-secondary h-8 px-2.5 text-[11px] font-semibold disabled:opacity-40"
                  aria-label="Next pending entry"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={closeReview}
                  className="ml-1 flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary transition-all hover:bg-surface"
                  aria-label="Close review"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="grid gap-5 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              {/* Live preview: what a customer sees if this is approved. */}
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-text-secondary">Listing preview</p>
                <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
                  <div className="flex items-center gap-3 border-b border-gray-100 p-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-surface text-base font-bold text-text-secondary ring-1 ring-gray-200">
                      {draft.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={draft.logo_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        (draft.name || '?').slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-text-primary">{draft.name || 'Business name'}</p>
                      <p className="truncate text-[11px] text-text-secondary">
                        {[draft.area, draft.city].filter(Boolean).join(', ') || 'City not set'}
                        {draft.price_range ? ` · ${draft.price_range}` : ''}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-whatsapp-700">✓ Verified listing</p>
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap gap-1.5">
                      {draft.categories.length ? (
                        draft.categories.map(category => (
                          <span
                            key={category}
                            className="rounded-full bg-whatsapp-50 px-2.5 py-1 text-[10px] font-semibold text-whatsapp-800"
                          >
                            {category}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-amber-700">Pick at least one category</span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-text-primary">
                      {draft.bio || 'No bio yet — the profile will show the name and categories only.'}
                    </p>
                    {draft.address && <p className="text-[11px] text-text-secondary">📍 {draft.address}</p>}
                    {draft.email && <p className="truncate text-[11px] text-text-secondary">✉️ {draft.email}</p>}
                    {draft.website && (
                      <p className="truncate text-[11px] font-semibold text-whatsapp-700">{draft.website}</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="inline-flex h-9 items-center rounded-xl bg-whatsapp-500 px-3.5 text-[11px] font-bold text-white">
                        WhatsApp
                      </span>
                      <span className="inline-flex h-9 items-center rounded-xl border border-gray-200 px-3.5 text-[11px] font-semibold text-text-secondary">
                        {draft.phone || 'No number'}
                      </span>
                    </div>
                    {draft.images.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {draft.images.map(image => (
                          <div key={image} className="group relative h-16 w-16 overflow-hidden rounded-xl ring-1 ring-gray-200">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={image} alt="" className="h-full w-full object-cover" />
                            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/55 py-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft(current => (current ? { ...current, logo_url: image } : current))
                                }
                                className="text-[9px] font-bold text-white"
                                title="Use as the listing logo"
                              >
                                Logo
                              </button>
                              <button
                                type="button"
                                onClick={() => removeImage(image)}
                                className="text-[9px] font-bold text-red-300"
                                title="Remove image"
                              >
                                ✕
                              </button>
                            </div>
                            {draft.logo_url === image && (
                              <span className="absolute left-0.5 top-0.5 rounded bg-whatsapp-500 px-1 text-[8px] font-bold text-white">
                                LOGO
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {reviewItem.source_text && (
                  <details className="rounded-2xl border border-gray-200/80 bg-surface/60 p-3">
                    <summary className="cursor-pointer text-[11px] font-semibold text-text-secondary">
                      The text this entry was read from
                    </summary>
                    <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-text-primary">
                      {reviewItem.source_text}
                    </pre>
                  </details>
                )}
              </div>

              {/* Editable fields */}
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-text-secondary">Correct before approving</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Business name *</label>
                    <input
                      value={draft.name}
                      onChange={event => setDraft(current => (current ? { ...current, name: event.target.value } : current))}
                      className="input-field text-sm"
                      placeholder="e.g. Harare Solar Solutions"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Phone *</label>
                    <input
                      value={draft.phone}
                      onChange={event => setDraft(current => (current ? { ...current, phone: event.target.value } : current))}
                      className="input-field text-sm"
                      inputMode="tel"
                      placeholder="+263 77 123 4567"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Owner&apos;s WhatsApp</label>
                    <input
                      value={draft.owner_phone}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, owner_phone: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      inputMode="tel"
                      placeholder="The number that gets the setup link"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">WhatsApp username</label>
                    <input
                      value={draft.whatsapp_username}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, whatsapp_username: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      placeholder="auto-generated when empty"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Number for calls</label>
                    <input
                      value={draft.voice_phone}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, voice_phone: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      placeholder="Optional landline / hotline"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Categories *</label>
                    <MultiSearchSelect
                      options={categoryOptions}
                      values={draft.categories}
                      onChange={categories => setDraft(current => (current ? { ...current, categories } : current))}
                      onRequestName={handleRequestCategory}
                      preferCreate
                      createLabel={name => `Add "${name}" as a new category`}
                      placeholder="Select categories"
                    />
                    <p className="mt-1 text-[10px] text-text-secondary">
                      Can&apos;t find one? Type the category and press Enter to create it.
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">City</label>
                    <select
                      value={draft.city}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, city: event.target.value } : current))
                      }
                      className="input-field text-sm"
                    >
                      <option value="">Select city</option>
                      {zimbabweCities.map(city => (
                        <option key={city.name} value={city.name}>
                          {city.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Area</label>
                    <input
                      value={draft.area}
                      onChange={event => setDraft(current => (current ? { ...current, area: event.target.value } : current))}
                      className="input-field text-sm"
                      placeholder="e.g. Borrowdale"
                      list={`areas-${reviewId}`}
                    />
                    <datalist id={`areas-${reviewId}`}>
                      {(zimbabweCities.find(city => city.name === draft.city)?.areas || []).map(area => (
                        <option key={area} value={area} />
                      ))}
                    </datalist>
                  </div>
                  <div className="sm:col-span-2 rounded-2xl border border-whatsapp-200/80 bg-whatsapp-50/40 p-3">
                    <label className="flex items-start gap-2 text-xs font-semibold text-text-primary">
                      <input
                        type="checkbox"
                        checked={draft.makeOrg}
                        onChange={event =>
                          setDraft(current => {
                            if (!current) return current
                            const makeOrg = event.target.checked
                            return {
                              ...current,
                              makeOrg,
                              orgName: current.orgName || current.name,
                              branchCities: makeOrg ? current.branchCities : [],
                            }
                          })
                        }
                        className="mt-0.5"
                      />
                      <span>
                        Make this an organisation
                        <span className="block text-[10px] font-normal text-text-secondary">
                          This entry becomes the HQ. Pick other cities below and we copy its number, categories, description and logo into one branch for each city. You can edit each branch later in Listings.
                        </span>
                      </span>
                    </label>
                    {draft.makeOrg && (
                      <div className="mt-3 space-y-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-text-secondary">Organisation name</label>
                          <input
                            value={draft.orgName}
                            onChange={event =>
                              setDraft(current => (current ? { ...current, orgName: event.target.value } : current))
                            }
                            className="input-field text-sm"
                            placeholder={draft.name || 'Organisation name'}
                          />
                        </div>
                        <CityPicker
                          selected={draft.branchCities}
                          onChange={branchCities =>
                            setDraft(current => (current ? { ...current, branchCities } : current))
                          }
                          exclude={draft.city ? [draft.city] : []}
                          label="Branches in other cities"
                          hint={
                            draft.city
                              ? `${draft.city} is the HQ. Pick any other cities that should get a branch.`
                              : 'Pick every other city that should get a branch. Set the HQ city above first if you want to exclude it.'
                          }
                        />
                      </div>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Bio</label>
                    <textarea
                      rows={3}
                      value={draft.bio}
                      onChange={event => setDraft(current => (current ? { ...current, bio: event.target.value } : current))}
                      className="input-field resize-none text-sm"
                      placeholder="What the business does, in its own words."
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Price range</label>
                    <input
                      value={draft.price_range}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, price_range: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      placeholder="e.g. $10-$50"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Address</label>
                    <input
                      value={draft.address}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, address: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      placeholder="Optional street address"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Email (optional)</label>
                    <input
                      value={draft.email}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, email: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      inputMode="email"
                      placeholder="Only if the source gave one"
                    />
                    <p className="mt-1 text-[10px] text-text-secondary">
                      Captured from the pasted text when present — never invented. Leaving it blank keeps the listing without an email.
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">Website</label>
                    <input
                      value={draft.website}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, website: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      inputMode="url"
                      placeholder="e.g. example.co.zw"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">
                      Shortened website URL (optional)
                    </label>
                    <input
                      value={draft.website_short_url}
                      onChange={event =>
                        setDraft(current => (current ? { ...current, website_short_url: event.target.value } : current))
                      }
                      className="input-field text-sm"
                      inputMode="url"
                      placeholder="e.g. https://bit.ly/... (leave blank to use the default link)"
                    />
                    <p className="mt-1 text-[10px] text-text-secondary">
                      Run the website through a URL shortener, then paste it here. If filled, this short link is delivered to the owner instead of the default website link.
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-text-secondary">
                      Photos — first one is the logo, the rest go to the website gallery
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-whatsapp-500 px-3.5 py-2 text-[11px] font-bold text-white transition-colors hover:bg-whatsapp-600">
                        {uploading ? 'Uploading…' : 'Upload images'}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          disabled={uploading}
                          onChange={event => {
                            uploadImages(event.target.files)
                            event.target.value = ''
                          }}
                        />
                      </label>
                      <input
                        value={draft.logo_url}
                        onChange={event =>
                          setDraft(current => (current ? { ...current, logo_url: event.target.value } : current))
                        }
                        className="input-field min-w-0 flex-1 text-sm"
                        placeholder="…or paste an image URL"
                      />
                    </div>
                  </div>

                  {draft.images.length > 0 && (
                    <div className="sm:col-span-2 rounded-2xl border border-gray-200/80 bg-surface/50 p-3">
                      <p className="text-xs font-semibold text-text-primary">Products from these photos</p>
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        Name a photo and it becomes a shop product at that price. Leave the name empty and the photo only
                        appears in the website gallery.
                      </p>
                      <div className="mt-2 space-y-2">
                        {draft.images.map(image => {
                          const product = draft.products.find(row => row.image_url === image)
                          return (
                            <div key={image} className="flex items-center gap-2">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={image}
                                alt=""
                                className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-gray-200"
                              />
                              <input
                                value={product?.name || ''}
                                onChange={event => setProductFor(image, { name: event.target.value })}
                                className="input-field min-w-0 flex-1 text-xs py-1.5"
                                placeholder="Product name (optional)"
                              />
                              <input
                                value={product?.price || ''}
                                onChange={event => setProductFor(image, { price: event.target.value })}
                                className="input-field w-20 shrink-0 text-xs py-1.5"
                                inputMode="decimal"
                                placeholder="Price"
                              />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {dupeChecking && <p className="text-[11px] font-medium text-text-secondary">Checking the number…</p>}
                {duplicates.length > 0 && (
                  <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
                    <p className="font-bold">This number is already on the directory</p>
                    <ul className="mt-1 space-y-1">
                      {duplicates.map(hit => (
                        <li key={hit.id}>
                          {hit.name}
                          {hit.city ? ` · ${hit.city}` : ''}
                          {hit.phone ? ` · ${hit.phone}` : ''}
                          {hit.added_by_name ? ` · added by ${hit.added_by_name}` : ''}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1.5">
                      Approving would fork that listing&apos;s reviews and orders. Skip this entry or correct the number.
                      {draft.makeOrg && ' To add city branches for this existing number, open the Organizations tab, create the organization from that HQ listing, and pick the cities there.'}
                    </p>
                  </div>
                )}

                {actionError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                    {actionError}
                  </p>
                )}

                {reviewItem.status === 'pending' ? (
                  <>
                    <label className="flex items-start gap-2 rounded-xl bg-surface/70 px-3 py-2 text-[11px] text-text-primary">
                      <input
                        type="checkbox"
                        checked={notifyOwner}
                        onChange={event => setNotifyOwner(event.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Message the owner after approving (setup link, portal, and how to add products).{' '}
                        {!draft.owner_phone.trim() && (
                          <span className="font-semibold text-amber-700">No owner number — nobody will be messaged.</span>
                        )}
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={saveDraft}
                          disabled={saving || approving || skipping}
                          className="btn-secondary h-10 px-4 text-xs font-semibold"
                        >
                          {saving ? 'Saving…' : 'Save changes'}
                        </button>
                        <button
                          type="button"
                          onClick={skip}
                          disabled={saving || approving || skipping}
                          className="h-10 rounded-2xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-700 transition-all hover:bg-red-100 disabled:opacity-50"
                        >
                          {skipping ? 'Skipping…' : 'Skip entry'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={approve}
                        disabled={!canApprove || saving || approving || skipping}
                        className="btn-primary h-10 px-5 text-xs font-semibold"
                      >
                        {approving ? 'Publishing…' : 'Approve & publish'}
                      </button>
                    </div>
                    {!canApprove && duplicates.length === 0 && !dupeChecking && (
                      <p className="text-[11px] text-text-secondary">
                        A name, a usable phone number and at least one category are required.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
                    <button
                      type="button"
                      onClick={saveDraft}
                      disabled={saving}
                      className="btn-secondary h-10 px-4 text-xs font-semibold"
                    >
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button type="button" onClick={closeReview} className="btn-primary h-10 px-5 text-xs font-semibold">
                      Done
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
