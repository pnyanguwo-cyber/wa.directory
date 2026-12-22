'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import type { Business } from '@/types'
import { categories as staticCategories } from '@/data/categories'
import { zimbabweCities } from '@/data/zimbabwe-locations'
import MultiSearchSelect from '@/components/multi-search-select'
import LogoImage from '@/components/logo-image'
import { suggestShortNames } from '@/lib/short-links'
import { ConfirmDialog, adminFetch, AdminSectionHeader } from './shared'
import AdminSiteEditor from './admin-site-editor'

const PAGE_SIZE = 15
/** Most listings one bulk action may touch when picked one by one. */
const MAX_BULK = 10

/** Add the scheme owners usually leave out, so "shop.co.zw" saves as a link. */
function normalizeHttpUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(normalizeHttpUrl(value))
    return url.hostname.includes('.') && !/\s/.test(value)
  } catch {
    return false
  }
}

type SortOption = 'newest' | 'oldest' | 'name-asc' | 'name-desc' | 'rating-desc' | 'reviews-desc'

/** An existing listing that already holds the number being registered. */
interface DuplicateHit {
  id: string
  name: string
  slug: string | null
  phone: string
  city: string | null
  added_by_name?: string
}
type SubscriptionFilter = 'all' | 'premium' | 'basic'

/** Latest verification decision for a listing, from verification_log. */
interface VerificationInfo {
  actor: string
  action: string
  notify_ok: boolean
  notify_channel: string
  created_at: string
}

const ACTION_LABELS: Record<string, string> = {
  approved: 'approved',
  trial_activated: 'trial started',
  paid_activated: 'paid & live',
  unverified: 'unverified',
  rejected: 'rejected',
}

function shortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      timeZone: 'Africa/Harare',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

interface EditForm {
  name: string
  phone: string
  voice_phone: string
  country_code: string
  whatsapp_username: string
  categories: string[]
  city: string
  areas: string[]
  bio: string
  price_range: string
  catalog_link: string
  logo_url: string
  website: string
  website_short_url: string
  verified: boolean
  payment_status: string
  address: string
  // Optional: only present when the owner gave one (registration image/text).
  email: string
  show_location: boolean
  featured_eligible: boolean
  requested_category: string
}

function SkeletonRow() {
  return (
    <div className="neo-card p-4 flex flex-col gap-3 h-full">
      <div className="flex items-center gap-4">
        <div className="skeleton h-10 w-10 rounded-2xl shrink-0" />
        <div className="flex-1 space-y-2 min-w-0">
          <div className="skeleton h-4 w-full max-w-48 rounded" />
          <div className="skeleton h-3 w-2/3 max-w-32 rounded" />
        </div>
      </div>
      <div className="skeleton h-3 w-1/2 rounded" />
      <div className="grid grid-cols-3 gap-2 mt-auto">
        <div className="skeleton h-9 rounded-xl" />
        <div className="skeleton h-9 rounded-xl" />
        <div className="skeleton h-9 rounded-xl" />
      </div>
    </div>
  )
}

export default function AdminListings() {
  const router = useRouter()
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'pending'>('all')
  const [filterPay, setFilterPay] = useState<'all' | 'active' | 'pending' | 'expired' | 'unpaid'>('all')
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [filterSubscription, setFilterSubscription] = useState<SubscriptionFilter>('all')
  const [filterSeed, setFilterSeed] = useState<'all' | 'seeded' | 'live'>('all')
  const [selectWarning, setSelectWarning] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterCity, setFilterCity] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [subscriptionIds, setSubscriptionIds] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [dataLoading, setDataLoading] = useState(true)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Website editing gets its own full-screen surface: the website has far more
  // controls than a modal column can hold comfortably.
  const [siteBusiness, setSiteBusiness] = useState<Business | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  // Saving used to close the modal with no word of confirmation, so it was
  // impossible to tell a save from a mis-click.
  const [savedNote, setSavedNote] = useState('')
  // Short-link workflow: suggest an alias, copy it into the shortener, paste
  // the finished URL back. The pill on each row says whether one is stored.
  const [shortBusiness, setShortBusiness] = useState<Business | null>(null)
  const [shortUrlDraft, setShortUrlDraft] = useState('')
  const [shortNameIndex, setShortNameIndex] = useState(0)
  const [shortSaving, setShortSaving] = useState(false)
  const [shortError, setShortError] = useState('')
  const [shortCopied, setShortCopied] = useState(false)
  const [categoryOptions, setCategoryOptions] = useState<{ value: string; label: string }[]>([])
  const [addForm, setAddForm] = useState({
    name: '', categories: [] as string[], phone: '', whatsapp_username: '', city: '', areas: [] as string[],
    bio: '', price_range: '', whatsapp_link: '', catalog_link: '', logo_url: '',
    owner_phone: '', voice_phone: '',
  })
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')
  // The number is checked before the agent fills anything else in: an existing
  // listing means the registration must not happen at all.
  const [duplicates, setDuplicates] = useState<DuplicateHit[]>([])
  const [dupeChecking, setDupeChecking] = useState(false)
  const [editForm, setEditForm] = useState<EditForm | null>(null)
  const [editLogoFile, setEditLogoFile] = useState<File | null>(null)
  const [editLogoPreview, setEditLogoPreview] = useState('')
  const [editProducts, setEditProducts] = useState<any[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [newProductName, setNewProductName] = useState('')
  const [newProductPrice, setNewProductPrice] = useState('')
  const [newProductDesc, setNewProductDesc] = useState('')
  const [newProductImage, setNewProductImage] = useState('')
  const [savingProduct, setSavingProduct] = useState(false)
  const [editingProduct, setEditingProduct] = useState<any | null>(null)
  const [editProductName, setEditProductName] = useState('')
  const [editProductPrice, setEditProductPrice] = useState('')
  const [editProductDesc, setEditProductDesc] = useState('')
  const [editProductImage, setEditProductImage] = useState('')
  const [editProductStatus, setEditProductStatus] = useState('active')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [payBusyId, setPayBusyId] = useState<string | null>(null)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false)
  const [verifications, setVerifications] = useState<Record<string, VerificationInfo>>({})
  // One-by-one review of pending listings: select a batch (or press "Review
  // pending") and step through it in the editor without closing it between
  // businesses. The queue is fixed when it starts so the order never shifts
  // under the reviewer after an approval.
  const [reviewQueue, setReviewQueue] = useState<string[]>([])
  const [reviewIndex, setReviewIndex] = useState(-1)
  const [reviewBusy, setReviewBusy] = useState(false)

  useEffect(() => {
    refresh()
  }, [])

  // Deep link from the admin chats screen: ?site=<id> opens that business's
  // website editor as soon as the listings arrive.
  const [pendingSiteId, setPendingSiteId] = useState<string | null>(null)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('site')
    if (id) setPendingSiteId(id)
  }, [])
  useEffect(() => {
    if (!pendingSiteId) return
    const match = businesses.find(b => b.id === pendingSiteId)
    if (match) {
      setSiteBusiness(match)
      setPendingSiteId(null)
    }
  }, [pendingSiteId, businesses])

  // Debounced duplicate probe on the two numbers that can identify a listing.
  useEffect(() => {
    if (!showAddModal) {
      setDuplicates([])
      return
    }
    const digits = (value: string) => value.replace(/\D/g, '')
    const phone = addForm.phone.trim()
    const owner = addForm.owner_phone.trim()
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
        const res = await fetch(`/api/admin/duplicate-check?${params.toString()}`)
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
  }, [showAddModal, addForm.phone, addForm.owner_phone])

  // All data comes from one authenticated endpoint — the browser never
  // touches Supabase directly (required now that anon access is locked down).
  async function refresh() {
    const { ok, status, data } = await adminFetch('/api/admin/listings')
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setDataLoading(false)
      return
    }
    if (Array.isArray(data.businesses)) setBusinesses(data.businesses as Business[])
    const merged = new Map<string, string>()
    for (const c of staticCategories) merged.set(c.name, c.icon)
    for (const c of (data.categories || []) as { name: string; icon: string }[]) merged.set(c.name, c.icon)
    setCategoryOptions(
      Array.from(merged.entries()).map(([name, icon]) => ({ value: name, label: `${icon} ${name}` }))
    )
    setSubscriptionIds(new Set<string>(data.premiumIds || []))
    const trail: Record<string, VerificationInfo> = {}
    for (const row of (data.verifications || []) as (VerificationInfo & { business_id?: string | null })[]) {
      // Newest-first, so the first row seen is the latest decision.
      if (row.business_id && !trail[row.business_id]) {
        trail[row.business_id] = {
          actor: row.actor,
          action: row.action,
          notify_ok: row.notify_ok,
          notify_channel: row.notify_channel,
          created_at: row.created_at,
        }
      }
    }
    setVerifications(trail)
    setSelectedIds(new Set())
    setDataLoading(false)
  }

  function toggleSelect(id: string) {
    // Anything an action can do at once is capped; "all on page" is the
    // deliberate way past it so a stray click cannot sweep a whole page.
    if (!selectedIds.has(id) && selectedIds.size >= MAX_BULK) {
      setSelectWarning(`Up to ${MAX_BULK} at a time. Use "Select all on page" for more.`)
      return
    }
    setSelectWarning('')
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleBulkDelete() {
    const ids = [...selectedIds]
    if (ids.length === 0) return
    setBulkDeleting(true)
    const { ok, status } = await adminFetch('/api/admin/delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    })
    setBulkDeleting(false)
    setConfirmBulkDelete(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      return
    }
    setSelectedIds(new Set())
    refresh()
  }

  const stats = useMemo(() => {
    const total = businesses.length
    const verified = businesses.filter(b => b.verified).length
    const pending = total - verified
    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    const newThisWeek = businesses.filter(b => new Date(b.created_at) >= weekAgo).length
    return { total, verified, pending, newThisWeek }
  }, [businesses])

  const filtered = useMemo(() => {
    let list = businesses
    if (filterStatus === 'verified') list = list.filter(b => b.verified)
    if (filterStatus === 'pending') list = list.filter(b => !b.verified)
    if (filterSeed === 'seeded') list = list.filter(b => b.is_seed === true)
    if (filterSeed === 'live') list = list.filter(b => b.is_seed !== true)
    if (filterSubscription === 'premium') list = list.filter(b => subscriptionIds.has(b.id))
    if (filterSubscription === 'basic') list = list.filter(b => !subscriptionIds.has(b.id))
    if (filterPay !== 'all') {
      // Older rows may predate the column; treat missing as 'active' (the DB default).
      list = list.filter(b => ((b.payment_status as string) || 'active') === filterPay)
    }
    if (filterCategory) list = list.filter(b => b.category?.includes(filterCategory))
    if (filterCity) list = list.filter(b => (b.city || '').toLowerCase() === filterCity.toLowerCase())
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(b =>
        b.name.toLowerCase().includes(q) ||
        b.category?.some(c => c.toLowerCase().includes(q)) ||
        (b.city || '').toLowerCase().includes(q) ||
        (b.location || '').toLowerCase().includes(q) ||
        (b as { business_id?: string }).business_id?.toLowerCase().includes(q) ||
        (b as { username?: string }).username?.toLowerCase().includes(q) ||
        (b.phone || '').includes(q)
      )
    }
    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'newest': return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        case 'oldest': return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        case 'name-asc': return a.name.localeCompare(b.name)
        case 'name-desc': return b.name.localeCompare(a.name)
        case 'rating-desc': return (b.rating || 0) - (a.rating || 0)
        case 'reviews-desc': return (b.review_count || 0) - (a.review_count || 0)
        default: return 0
      }
    })
    return list
  }, [businesses, search, filterStatus, filterPay, sortBy, filterSubscription, filterCategory, filterCity, subscriptionIds, filterSeed])

  const uniqueCategories = useMemo(() => {
    const cats = new Set<string>()
    businesses.forEach(b => b.category?.forEach(c => cats.add(c)))
    return [...cats].sort()
  }, [businesses])

  const uniqueCities = useMemo(() => {
    const cities = new Set<string>()
    businesses.forEach(b => { if (b.city) cities.add(b.city) })
    return [...cities].sort()
  }, [businesses])

  const hasActiveFilters = filterStatus !== 'all' || filterPay !== 'all' || filterSubscription !== 'all' || filterSeed !== 'all' || filterCategory || filterCity || sortBy !== 'newest'

  function clearFilters() {
    setFilterStatus('all')
    setFilterPay('all')
    setFilterSubscription('all')
    setFilterSeed('all')
    setFilterCategory('')
    setFilterCity('')
    setSortBy('newest')
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const pageIds = paginated.map(b => b.id)
  const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id))

  function toggleSelectPage() {
    setSelectWarning('')
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (allPageSelected) pageIds.forEach(id => next.delete(id))
      else pageIds.forEach(id => next.add(id))
      return next
    })
  }

  function selectAllSeeded() {
    const ids = businesses.filter(b => b.is_seed === true).map(b => b.id)
    setSelectWarning('')
    setSelectedIds(new Set(ids))
    setFilterSeed('seeded')
  }

  useEffect(() => {
    setPage(1)
  }, [search, filterStatus, filterPay])

  const handleToggleVerify = async (id: string, current: boolean) => {
    setTogglingId(id)
    const res = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, verified: !current }),
    })
    setTogglingId(null)
    if (res.ok) {
      setBusinesses(prev => prev.map(b => b.id === id ? { ...b, verified: !current } : b))
      // The trail (who, when, was the message accepted) is written server-side;
      // pull it back so the row shows this decision, not the previous one.
      refresh()
    } else if (res.status === 401) {
      router.push('/admin-login')
    }
  }

  const shortSuggestions = useMemo(
    () => (shortBusiness ? suggestShortNames(shortBusiness) : []),
    [shortBusiness]
  )
  const shortSuggestion =
    shortSuggestions.length > 0 ? shortSuggestions[shortNameIndex % shortSuggestions.length] : ''

  function openShortLink(b: Business) {
    setShortBusiness(b)
    setShortUrlDraft(b.short_url || '')
    setShortNameIndex(0)
    setShortError('')
    setShortCopied(false)
  }

  async function copyShortName(name: string) {
    if (!name) return
    try {
      await navigator.clipboard.writeText(name)
      setShortCopied(true)
      setTimeout(() => setShortCopied(false), 1600)
    } catch {
      setShortError('Clipboard blocked — select the name and copy it by hand.')
    }
  }

  async function saveShortLink(clear = false) {
    if (!shortBusiness || shortSaving) return
    if (!clear && !shortUrlDraft.trim()) {
      setShortError('Paste the finished short link first.')
      return
    }
    setShortSaving(true)
    setShortError('')
    const { ok, status, data } = await adminFetch('/api/admin/short-link', {
      method: 'POST',
      body: JSON.stringify({
        business_id: shortBusiness.id,
        short_url: clear ? '' : shortUrlDraft,
        short_name: shortSuggestion,
      }),
    })
    setShortSaving(false)
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      setShortError(data?.error || 'Could not save the short link.')
      return
    }
    setBusinesses(prev =>
      prev.map(b =>
        b.id === shortBusiness.id
          ? { ...b, short_url: data?.short_url || '', short_name: data?.short_name || '' }
          : b
      )
    )
    setSavedNote(clear ? `Short link removed from ${shortBusiness.name}` : `Short link saved for ${shortBusiness.name}`)
    setTimeout(() => setSavedNote(''), 3200)
    setShortBusiness(null)
  }

  const STATUS_STYLES: Record<string, string> = {
    active: 'bg-whatsapp-100 text-whatsapp-800',
    pending: 'bg-amber-100 text-amber-700',
    expired: 'bg-red-100 text-red-700',
    unpaid: 'bg-gray-100 text-gray-600',
  }

  const handleSetPayment = async (id: string, payment_status: string) => {
    setPayBusyId(id)
    const { ok, status } = await adminFetch('/api/admin/payment-status', {
      method: 'POST',
      body: JSON.stringify({ id, payment_status }),
    })
    setPayBusyId(null)
    if (ok) {
      setBusinesses(prev => prev.map(b => b.id === id ? { ...b, payment_status: payment_status as Business['payment_status'] } : b))
    } else if (status === 401) {
      router.push('/admin-login')
    } else {
      refresh()
    }
  }

  const handleDelete = async (id: string) => {
    setConfirmDelete(null)
    setDeletingId(id)
    const res = await fetch('/api/admin/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setDeletingId(null)
    if (res.ok) {
      setBusinesses(prev => prev.filter(b => b.id !== id))
    } else if (res.status === 401) {
      router.push('/admin-login')
    }
  }

  const handleAddBusiness = async (e: React.FormEvent) => {
    e.preventDefault()
    setAddError('')
    setAdding(true)
    const res = await fetch('/api/admin/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...addForm,
        area: addForm.areas[0] || '',
        areas: addForm.areas,
        category: addForm.categories,
        verified: true,
      }),
    })
    const data = await res.json()
    setAdding(false)
    if (res.ok) {
      setShowAddModal(false)
      setAddForm({ name: '', categories: [], phone: '', whatsapp_username: '', city: '', areas: [], bio: '', price_range: '', whatsapp_link: '', catalog_link: '', logo_url: '', owner_phone: '', voice_phone: '' })
      setDuplicates([])
      refresh()
    } else if (res.status === 401) {
      router.push('/admin-login')
    } else {
      if (Array.isArray(data.duplicates)) setDuplicates(data.duplicates as DuplicateHit[])
      setAddError(data.error || 'Failed to add business')
    }
  }

  function closeEdit() {
    setEditingId(null)
    setEditForm(null)
    setReviewQueue([])
    setReviewIndex(-1)
  }

  const openEdit = (b: Business) => {
    setEditForm({
      name: b.name,
      phone: b.phone,
      voice_phone: b.voice_phone || '',
      country_code: b.country_code || '+263',
      whatsapp_username: b.whatsapp_username || '',
      categories: b.category || [],
      city: b.city || '',
      areas: b.areas?.length ? b.areas : (b.area ? [b.area] : []),
      bio: b.bio || '',
      price_range: b.price_range || '',
      catalog_link: b.catalog_link || '',
      logo_url: b.logo_url || '',
      website: (b as { website?: string }).website || '',
      website_short_url: (b as { website_short_url?: string | null }).website_short_url || '',
      verified: b.verified,
      payment_status: (b as { payment_status?: string }).payment_status || 'active',
      address: b.address || '',
      email: (b as { email?: string | null }).email || '',
      show_location: b.show_location !== false,
      featured_eligible: b.featured_eligible !== false,
      requested_category: (b as { requested_category?: string | null }).requested_category || '',
    })
    setEditingId(b.id)
    setEditLogoFile(null)
    setEditLogoPreview('')
    // Fetch products for this business
    setEditProducts([])
    setLoadingProducts(true)
    fetch(`/api/admin/products?business_id=${b.id}`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.items)) setEditProducts(d.items) })
      .catch(() => {})
      .finally(() => setLoadingProducts(false))
  }

  async function saveEdit(closeAfter = true): Promise<boolean> {
    if (!editForm || !editingId) return false
    setFormError('')

    // Links are the easiest field to get wrong: accept a bare domain, but
    // refuse anything that is not a real http(s) address.
    for (const [label, value] of [
      ['Website', editForm.website],
      ['Shortened website URL', editForm.website_short_url],
      ['Catalog link', editForm.catalog_link],
      ['Logo URL', editForm.logo_url],
    ] as const) {
      if (value.trim() && !isValidHttpUrl(value)) {
        setFormError(`${label} must look like example.com or https://example.com`)
        return false
      }
    }

    setSaving(true)
    try {
    // If an image was picked from disk, upload it first and use the returned
    // public URL — never persist a base64 data URL (it fails URL validation
    // and bloats the row).
    let logoUrl = editForm.logo_url
    if (editLogoFile) {
      const uploadForm = new FormData()
      uploadForm.append('file', editLogoFile)
      const uploadRes = await fetch('/api/upload', { method: 'POST', body: uploadForm, credentials: 'include' })
      if (!uploadRes.ok) {
        const errData = await uploadRes.json().catch(() => ({}))
        throw new Error(errData?.error || 'Logo upload failed')
      }
      const { url } = await uploadRes.json()
      if (!url) throw new Error('Logo upload failed')
      logoUrl = url
    }
    const payload = {
      ...editForm,
      // The editor stores categories as `categories`, the API reads `category`.
      // Without this mapping every save sent `category: undefined` and the
      // update wiped the listing's categories.
      category: editForm.categories,
      website: normalizeHttpUrl(editForm.website),
      website_short_url: normalizeHttpUrl(editForm.website_short_url),
      catalog_link: normalizeHttpUrl(editForm.catalog_link),
      logo_url: normalizeHttpUrl(logoUrl),
    }
    const { ok, status, data } = await adminFetch('/api/admin/update-business', {
      method: 'POST',
      body: JSON.stringify({ id: editingId, ...payload }),
    })
    if (ok) {
      setSavedNote(`Saved ${payload.name}`)
      setTimeout(() => setSavedNote(''), 3200)
      if (closeAfter) closeEdit()
      refresh()
      return true
    }
    if (status === 401) router.push('/admin-login')
    else setFormError(data?.error || 'Failed to save')
    return false
  } catch (err) {
    setFormError(err instanceof Error ? err.message : 'Failed to save')
    return false
  } finally {
    setSaving(false)
  }
  }

  const handleSaveEdit = (e?: React.FormEvent) => {
    e?.preventDefault()
    // Enter inside a field saves; during a review batch it must not close the
    // window and lose the queue, so it behaves like "Save changes" there.
    void saveEdit(reviewQueue.length === 0)
  }

  // Open the listing at `index` in the fixed review queue. A listing deleted
  // between steps is stepped over instead of stranding the reviewer.
  function openReviewAt(index: number) {
    const id = reviewQueue[index]
    if (!id) {
      closeEdit()
      return
    }
    const target = businesses.find(b => b.id === id)
    if (!target) {
      if (index + 1 < reviewQueue.length) {
        setReviewIndex(index + 1)
        openReviewAt(index + 1)
      } else {
        closeEdit()
      }
      return
    }
    setReviewIndex(index)
    openEdit(target)
  }

  function startReview(ids: string[]) {
    const queue = ids.filter(id => businesses.some(b => b.id === id))
    if (!queue.length) return
    setReviewQueue(queue)
    setReviewIndex(0)
    const first = businesses.find(b => b.id === queue[0])
    if (first) openEdit(first)
  }

  function advanceReview(direction: 1 | -1) {
    const index = reviewIndex + direction
    if (index < 0) return
    if (index >= reviewQueue.length) {
      closeEdit()
      return
    }
    openReviewAt(index)
  }

  // Approve the listing on screen and move straight to the next one. The
  // fields are saved first (through the same endpoint as Save Changes), then
  // /api/admin/verify runs so the owner still gets the usual live message —
  // update-business deliberately sends none.
  async function handleApproveAndNext() {
    if (!editForm || !editingId || saving || reviewBusy) return
    const id = editingId
    const name = editForm.name
    const wasVerified = businesses.find(b => b.id === id)?.verified === true
    const saved = await saveEdit(false)
    if (!saved) return
    if (!wasVerified) {
      setReviewBusy(true)
      try {
        const res = await fetch('/api/admin/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, verified: true }),
        })
        if (!res.ok) {
          if (res.status === 401) {
            router.push('/admin-login')
            return
          }
          const data = await res.json().catch(() => ({}))
          setFormError(data?.error || 'Saved, but this listing could not be verified.')
          return
        }
        setBusinesses(prev => prev.map(b => (b.id === id ? { ...b, verified: true } : b)))
        setSavedNote(`Approved ${name}`)
      } catch {
        setFormError('Saved, but the verification request failed.')
        return
      } finally {
        setReviewBusy(false)
      }
    } else {
      setSavedNote(`Saved ${name}`)
    }
    setTimeout(() => setSavedNote(''), 3200)
    const nextIndex = reviewIndex + 1
    if (nextIndex < reviewQueue.length) {
      setReviewIndex(nextIndex)
      openReviewAt(nextIndex)
    } else {
      closeEdit()
      refresh()
    }
  }

  const editingVerified = editingId ? businesses.find(b => b.id === editingId)?.verified === true : false

  return (
    <div className="space-y-6">
      {savedNote && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-xs font-semibold text-white shadow-2xl animate-slide-up"
        >
          {savedNote}
        </div>
      )}

      {confirmDelete && (
        <ConfirmDialog
          message={`Delete "${businesses.find(b => b.id === confirmDelete)?.name || 'this business'}"? This action cannot be undone.`}
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {confirmBulkDelete && (
        <ConfirmDialog
          message={`Permanently delete ${selectedIds.size} listing${selectedIds.size === 1 ? '' : 's'}? This action cannot be undone.`}
          onConfirm={handleBulkDelete}
          onCancel={() => setConfirmBulkDelete(false)}
        />
      )}

      {selectedIds.size > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 animate-slide-up">
          <div className="flex items-center gap-3 bg-gray-900 text-white rounded-full shadow-2xl px-5 py-3">
            <span className="text-xs font-bold whitespace-nowrap">{selectedIds.size} selected</span>
            {selectWarning && <span className="text-[10px] text-amber-300 whitespace-nowrap">{selectWarning}</span>}
            <button
              onClick={() => startReview(filtered.filter(b => selectedIds.has(b.id)).map(b => b.id))}
              className="h-8 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold transition-all active:scale-95"
            >
              Review
            </button>
            <button
              onClick={() => setConfirmBulkDelete(true)}
              disabled={bulkDeleting}
              className="h-8 px-3.5 rounded-full bg-red-500 hover:bg-red-600 text-xs font-bold transition-all disabled:opacity-50 active:scale-95"
            >
              {bulkDeleting ? 'Deleting...' : 'Delete selected'}
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold transition-all active:scale-95"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 bg-black/40 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl w-[95vw] max-w-[1400px] p-6 space-y-5 animate-slide-up my-auto border border-white">
             <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h2 className="text-lg font-bold text-text-primary">Add New Business</h2>
              <button onClick={() => setShowAddModal(false)} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-surface text-text-secondary transition-all">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleAddBusiness} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* The number comes first: it is the one thing that decides
                    whether this registration may happen at all. */}
                <div className="sm:col-span-2 rounded-2xl border border-gray-200/80 bg-surface/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-text-primary block">WhatsApp number *</label>
                    <span className="text-[10px] font-semibold text-text-secondary">Checked first</span>
                  </div>
                  <input type="text" required value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} className="input-field text-sm mt-1.5" placeholder="+263 77 123 4567" inputMode="tel" />
                  <p className="text-[11px] text-text-secondary mt-1">
                    Enter the business number before anything else — we check it against every existing listing as you type.
                  </p>
                  {dupeChecking && (
                    <p className="mt-2 text-[11px] font-medium text-text-secondary">Checking the number…</p>
                  )}
                  {duplicates.length > 0 && (
                    <div role="alert" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
                      <p className="font-bold">This number is already on the directory</p>
                      <ul className="mt-1 space-y-1">
                        {duplicates.map(hit => (
                          <li key={hit.id}>
                            <a
                              href={`/business/${hit.slug || hit.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold underline underline-offset-2"
                            >
                              {hit.name}
                            </a>
                            {hit.city ? ` · ${hit.city}` : ''}
                            {hit.phone ? ` · ${hit.phone}` : ''}
                            {hit.added_by_name ? ` · added by ${hit.added_by_name}` : ''}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5">
                        A number can only be registered by its owner. If this is their shop, ask them to add a branch
                        from their own portal — it will not be added again here.
                      </p>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Owner's WhatsApp number</label>
                  <input type="text" value={addForm.owner_phone} onChange={e => setAddForm(f => ({ ...f, owner_phone: e.target.value }))} className="input-field text-sm" placeholder="Optional — the number that will own this listing" inputMode="tel" />
                  <p className="text-[11px] text-text-secondary mt-1">
                    Adding this for someone else? Enter their number. It becomes the listing's phone, and we send them the setup links so they complete registration and receive the cart and order replies — not you.
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Business Name *</label>
                  <input type="text" required value={addForm.name} onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))} className="input-field text-sm" placeholder="e.g. Harare Solar Solutions" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Number for calls</label>
                  <input type="text" value={addForm.voice_phone} onChange={e => setAddForm(f => ({ ...f, voice_phone: e.target.value }))} className="input-field text-sm" placeholder="Optional — a landline or hotline customers can call" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">WhatsApp Username *</label>
                  <input type="text" required value={addForm.whatsapp_username} onChange={e => setAddForm(f => ({ ...f, whatsapp_username: e.target.value }))} className="input-field text-sm" placeholder="e.g. johnsplumbing" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Categories</label>
                  <MultiSearchSelect
                    options={categoryOptions}
                    values={addForm.categories}
                    onChange={cats => setAddForm(f => ({ ...f, categories: cats }))}
                    placeholder="Select categories"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">City</label>
                  <select value={addForm.city} onChange={e => setAddForm(f => ({ ...f, city: e.target.value, areas: [] }))} className="input-field text-sm">
                    <option value="">Select city</option>
                    {zimbabweCities.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Areas</label>
                  <MultiSearchSelect
                    options={(zimbabweCities.find(c => c.name === addForm.city)?.areas || []).map(a => ({ value: a, label: a }))}
                    values={addForm.areas}
                    onChange={areas => setAddForm(f => ({ ...f, areas }))}
                    primary
                    placeholder="Select areas"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Short Bio</label>
                  <textarea rows={2} value={addForm.bio} onChange={e => setAddForm(f => ({ ...f, bio: e.target.value }))} className="input-field text-sm resize-none" placeholder="Brief business summary..." />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Price Range</label>
                  <input type="text" value={addForm.price_range} onChange={e => setAddForm(f => ({ ...f, price_range: e.target.value }))} className="input-field text-sm" placeholder="e.g. $10-$50" />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Logo URL</label>
                  <input type="text" value={addForm.logo_url} onChange={e => setAddForm(f => ({ ...f, logo_url: e.target.value }))} className="input-field text-sm" placeholder="https://..." />
                </div>
              </div>
              {addError && <p className="text-red-500 text-xs font-medium">{addError}</p>}
              <div className="flex gap-2.5 justify-end pt-3 border-t border-gray-100">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary h-10 px-4 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={adding || dupeChecking || duplicates.length > 0 || addForm.categories.length === 0} className="btn-primary h-10 px-5 text-xs font-semibold">
                  {adding ? 'Adding Business...' : duplicates.length > 0 ? 'Number already registered' : 'Add Business'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {shortBusiness && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg space-y-4 rounded-3xl border border-white bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-slide-up">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-text-primary">Short link</h2>
                <p className="mt-0.5 text-xs text-text-secondary">{shortBusiness.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShortBusiness(null)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary transition-all hover:bg-surface"
                aria-label="Close short link editor"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-3 text-xs text-text-secondary">
              <p>
                Copy the suggested name into your shortener, then paste the finished URL back here. Every verification
                message for this listing will use it instead of the long profile link.
              </p>
              <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-surface/70 px-3 py-2">
                <code className="min-w-0 flex-1 truncate text-xs font-bold text-text-primary">
                  {shortSuggestion || 'listing'}
                </code>
                <button
                  type="button"
                  onClick={() => copyShortName(shortSuggestion)}
                  className="shrink-0 text-[11px] font-bold text-whatsapp-700 hover:underline"
                >
                  {shortCopied ? 'Copied ✓' : 'Copy name'}
                </button>
                {shortSuggestions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShortNameIndex(index => index + 1)}
                    className="shrink-0 text-[11px] font-semibold text-text-secondary hover:underline"
                  >
                    Another
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-text-secondary">Paste-back slot</label>
                <input
                  value={shortUrlDraft}
                  onChange={event => setShortUrlDraft(event.target.value)}
                  className="input-field text-sm"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://bit.ly/…"
                />
              </div>

              <p className="rounded-xl bg-surface/70 px-3 py-2 text-[11px]">
                Long profile:{' '}
                <a
                  href={`/business/${shortBusiness.slug || shortBusiness.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-whatsapp-700 hover:underline"
                >
                  /business/{shortBusiness.slug || shortBusiness.id}
                </a>
                {!shortBusiness.short_url && (
                  <span className="mt-1 block text-text-secondary">
                    Without one, messages use the free /u/{shortBusiness.username || shortBusiness.slug || shortBusiness.id}{' '}
                    shortcut.
                  </span>
                )}
              </p>

              {shortBusiness.short_url && (
                <a
                  href={shortBusiness.short_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate rounded-xl border border-whatsapp-200 bg-whatsapp-50 px-3 py-2 font-semibold text-whatsapp-800 hover:bg-whatsapp-100"
                >
                  Current: {shortBusiness.short_url} ↗
                </a>
              )}

              {shortError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                  {shortError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
              {shortBusiness.short_url ? (
                <button
                  type="button"
                  onClick={() => saveShortLink(true)}
                  disabled={shortSaving}
                  className="h-9 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition-all hover:bg-red-100 disabled:opacity-50"
                >
                  Remove short link
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShortBusiness(null)}
                  className="btn-secondary h-9 px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => saveShortLink(false)}
                  disabled={shortSaving}
                  className="btn-primary h-9 px-4 text-xs font-semibold"
                >
                  {shortSaving ? 'Saving…' : 'Save short link'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingId && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-2 py-4 bg-black/40 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl w-[95vw] max-w-[1400px] p-0 animate-slide-up my-auto border border-white max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-gray-100 shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-text-primary">
                  {reviewQueue.length > 0 ? `Review ${reviewIndex + 1} of ${reviewQueue.length}` : 'Edit Business'}
                </h2>
                {reviewQueue.length > 0 && (
                  <p className="truncate text-[11px] text-text-secondary">
                    {editForm.name || 'Untitled listing'} — approve one and the next opens in place.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {reviewQueue.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => advanceReview(-1)}
                      disabled={reviewIndex <= 0}
                      className="btn-secondary h-8 px-2.5 text-[11px] font-semibold disabled:opacity-40"
                      aria-label="Previous listing"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => advanceReview(1)}
                      disabled={reviewIndex >= reviewQueue.length - 1}
                      className="btn-secondary h-8 px-2.5 text-[11px] font-semibold disabled:opacity-40"
                      aria-label="Next listing"
                    >
                      →
                    </button>
                  </>
                )}
                <button onClick={closeEdit} className="ml-1 w-8 h-8 flex items-center justify-center rounded-xl hover:bg-surface text-text-secondary transition-all" aria-label="Close editor">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <form id="edit-business-form" onSubmit={handleSaveEdit} className="space-y-4 overflow-y-auto flex-1 px-6 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Business Name *</label>
                  <input type="text" required value={editForm.name} onChange={e => setEditForm(f => ({ ...f!, name: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Phone *</label>
                  <input type="text" required value={editForm.phone} onChange={e => setEditForm(f => ({ ...f!, phone: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Number for calls</label>
                  <input type="text" value={editForm.voice_phone} onChange={e => setEditForm(f => ({ ...f!, voice_phone: e.target.value }))} className="input-field text-sm" placeholder="Optional landline / hotline" />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">WhatsApp Username</label>
                  <input type="text" value={editForm.whatsapp_username} onChange={e => setEditForm(f => ({ ...f!, whatsapp_username: e.target.value }))} className="input-field text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Categories</label>
                  <MultiSearchSelect
                    options={categoryOptions}
                    values={editForm.categories}
                    onChange={cats => setEditForm(f => ({ ...f!, categories: cats }))}
                    placeholder="Select categories"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">City</label>
                  <select value={editForm.city} onChange={e => setEditForm(f => ({ ...f!, city: e.target.value, areas: [] }))} className="input-field text-sm">
                    <option value="">Select city</option>
                    {zimbabweCities.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Areas</label>
                  <MultiSearchSelect
                    options={(zimbabweCities.find(c => c.name === editForm.city)?.areas || []).map(a => ({ value: a, label: a }))}
                    values={editForm.areas}
                    onChange={areas => setEditForm(f => ({ ...f!, areas }))}
                    primary
                    placeholder="Select areas"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Suggested category (as typed by owner)</label>
                  <input type="text" value={editForm.requested_category} onChange={e => setEditForm(f => ({ ...f!, requested_category: e.target.value }))} className="input-field text-sm" placeholder="e.g. Electrcity meters" />
                  <p className="text-[11px] text-text-secondary mt-0.5">
                    The owner&apos;s own wording when they asked for a new category. Correct the spelling here and the pending request is renamed to match.
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Bio</label>
                  <textarea rows={2} value={editForm.bio} onChange={e => setEditForm(f => ({ ...f!, bio: e.target.value }))} className="input-field text-sm resize-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Price Range</label>
                  <input type="text" value={editForm.price_range} onChange={e => setEditForm(f => ({ ...f!, price_range: e.target.value }))} className="input-field text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Website</label>
                  <input
                    type="text"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={editForm.website}
                    onChange={e => setEditForm(f => ({ ...f!, website: e.target.value }))}
                    className="input-field text-sm"
                    placeholder="e.g. example.co.zw"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Shortened website URL (optional)</label>
                  <input
                    type="text"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={editForm.website_short_url}
                    onChange={e => setEditForm(f => ({ ...f!, website_short_url: e.target.value }))}
                    className="input-field text-sm"
                    placeholder="e.g. https://bit.ly/... (leave blank to use the default link)"
                  />
                  <p className="mt-1 text-[10px] text-text-secondary">
                    Run the website through a URL shortener, then paste it here. If filled, this short link is delivered to the owner instead of the default website link.
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Catalog Link</label>
                  <input
                    type="text"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={editForm.catalog_link}
                    onChange={e => setEditForm(f => ({ ...f!, catalog_link: e.target.value }))}
                    className="input-field text-sm"
                    placeholder="e.g. example.co.zw/catalogue"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Logo / Product Photo</label>
                  <input
                    type="text"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={editForm.logo_url}
                    onChange={e => setEditForm(f => ({ ...f!, logo_url: e.target.value }))}
                    className="input-field text-sm"
                    placeholder="e.g. example.co.zw/logo.png"
                  />
                  <div className="mt-2 flex items-center gap-3">
                    <label className="flex items-center gap-2 px-4 py-2 rounded-xl bg-whatsapp-500 text-white text-xs font-bold cursor-pointer hover:bg-whatsapp-600 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0 2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={e => {
                          const file = e.target.files?.[0]
                          if (file && file.type.startsWith('image/')) {
                            if (file.size > 6 * 1024 * 1024) {
                              setFormError('Image too large (max 6MB)')
                              return
                            }
                            setFormError('')
                            setEditLogoFile(file)
                            setEditLogoPreview(URL.createObjectURL(file))
                          }
                          // reset input so the same file can be re-picked
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {(editLogoPreview || editForm.logo_url) && (
                      <img src={editLogoPreview || editForm.logo_url} alt="Preview" className="h-12 w-12 rounded-xl object-cover ring-1 ring-gray-200" />
                    )}
                  </div>
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-text-secondary">
                  <input
                    type="checkbox"
                    checked={editForm.verified}
                    onChange={e => setEditForm(f => ({ ...f!, verified: e.target.checked }))}
                    className="w-4 h-4 accent-whatsapp-600"
                  />
                  Verified (approved)
                </label>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Payment status</label>
                  <select
                    value={editForm.payment_status}
                    onChange={e => setEditForm(f => ({ ...f!, payment_status: e.target.value }))}
                    className="input-field text-sm"
                  >
                    <option value="active">Active — visible in search</option>
                    <option value="pending">Pending — payment awaiting confirmation</option>
                    <option value="expired">Expired — hidden (lapsed)</option>
                    <option value="unpaid">Unpaid — hidden</option>
                  </select>
                  <p className="text-[11px] text-text-secondary mt-0.5">Only “Active” listings appear in public search.</p>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Address</label>
                  <input type="text" value={editForm.address} onChange={e => setEditForm(f => ({ ...f!, address: e.target.value }))} className="input-field text-sm" placeholder="e.g. 123 Samora Machel Ave" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-text-secondary mb-1 block">Email (optional)</label>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    spellCheck={false}
                    value={editForm.email}
                    onChange={e => setEditForm(f => ({ ...f!, email: e.target.value }))}
                    className="input-field text-sm"
                    placeholder="Only if the business gave one"
                  />
                  <p className="mt-1 text-[10px] text-text-secondary">
                    Captured from the owner&apos;s registration image or text — never asked for. Blank keeps the listing without an email.
                  </p>
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-text-secondary">
                  <input
                    type="checkbox"
                    checked={editForm.show_location}
                    onChange={e => setEditForm(f => ({ ...f!, show_location: e.target.checked }))}
                    className="w-4 h-4 accent-whatsapp-600"
                  />
                  Show address on profile (enables Google Maps directions)
                </label>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-text-secondary">
                  <input
                    type="checkbox"
                    checked={editForm.featured_eligible}
                    onChange={e => setEditForm(f => ({ ...f!, featured_eligible: e.target.checked }))}
                    className="w-4 h-4 accent-whatsapp-600"
                  />
                  Eligible for Featured section
                </label>
              </div>

              {/* Products management section */}
              <div className="border-t border-gray-100 pt-4 space-y-3">
                <h3 className="text-sm font-bold text-text-primary">Products / Listings</h3>
                {loadingProducts ? (
                  <p className="text-xs text-text-secondary">Loading products…</p>
                ) : (
                  <div className="space-y-2">
                    {editProducts.length === 0 && (
                      <p className="text-xs text-text-secondary">No products yet.</p>
                    )}
                    {editProducts.map((p: any) => (
                      <div key={p.id} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-surface/50 p-3">
                        {p.image_url && <img src={p.image_url} alt="" className="h-10 w-10 rounded-lg object-cover" />}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-text-primary truncate">{p.name}</p>
                          <p className="text-xs text-text-secondary">{p.price} {p.currency_code} · {p.status}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p)
                              setEditProductName(p.name || '')
                              setEditProductPrice(String(p.price ?? ''))
                              setEditProductDesc(p.description || '')
                              setEditProductImage(p.image_url || '')
                              setEditProductStatus(p.status || 'active')
                            }}
                            className="btn-secondary h-7 px-3 text-xs font-semibold"
                          >Edit</button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await fetch(`/api/admin/products?id=${p.id}`, { method: 'DELETE', credentials: 'include' })
                                setEditProducts(prev => prev.filter(x => x.id !== p.id))
                              } catch {}
                            }}
                            className="h-7 px-3 text-xs font-semibold rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 transition-all"
                          >Delete</button>
                        </div>
                      </div>
                    ))}
                    {/* Edit product form */}
                    {editingProduct && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2">
                        <p className="text-xs font-bold text-blue-700">Edit Product: {editingProduct.name}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input type="text" value={editProductName} onChange={e => setEditProductName(e.target.value)} placeholder="Name" className="input-field text-sm" />
                          <input type="number" value={editProductPrice} onChange={e => setEditProductPrice(e.target.value)} placeholder="Price" className="input-field text-sm" />
                          <input type="text" value={editProductImage} onChange={e => setEditProductImage(e.target.value)} placeholder="Image URL" className="input-field text-sm" />
                        </div>
                        <input type="text" value={editProductDesc} onChange={e => setEditProductDesc(e.target.value)} placeholder="Description (optional)" className="input-field text-sm" />
                        <select value={editProductStatus} onChange={e => setEditProductStatus(e.target.value)} className="input-field text-sm">
                          <option value="active">Active</option>
                          <option value="draft">Draft</option>
                        </select>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!editingProduct) return
                              try {
                                const res = await fetch('/api/admin/products', {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  credentials: 'include',
                                  body: JSON.stringify({
                                    id: editingProduct.id,
                                    name: editProductName.trim(),
                                    price: Number(editProductPrice) || 0,
                                    description: editProductDesc.trim(),
                                    image_url: editProductImage.trim(),
                                    status: editProductStatus,
                                  }),
                                })
                                const data = await res.json()
                                if (data.item) {
                                  setEditProducts(prev => prev.map(x => x.id === data.item.id ? data.item : x))
                                  setEditingProduct(null)
                                }
                              } catch {}
                            }}
                            className="btn-primary h-8 px-4 text-xs font-semibold"
                          >Save Product</button>
                          <button
                            type="button"
                            onClick={() => setEditingProduct(null)}
                            className="btn-secondary h-8 px-4 text-xs font-semibold"
                          >Cancel</button>
                        </div>
                      </div>
                    )}
                    {/* Add product form */}
                    <div className="rounded-xl border border-gray-200 bg-white p-3 space-y-2">
                      <p className="text-xs font-bold text-text-secondary">Add Product</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input type="text" value={newProductName} onChange={e => setNewProductName(e.target.value)} placeholder="Name" className="input-field text-sm" />
                        <input type="number" value={newProductPrice} onChange={e => setNewProductPrice(e.target.value)} placeholder="Price" className="input-field text-sm" />
                        <input type="text" value={newProductImage} onChange={e => setNewProductImage(e.target.value)} placeholder="Image URL" className="input-field text-sm" />
                      </div>
                      <input type="text" value={newProductDesc} onChange={e => setNewProductDesc(e.target.value)} placeholder="Description (optional)" className="input-field text-sm" />
                      <button
                        type="button"
                        disabled={savingProduct || !newProductName.trim()}
                        onClick={async () => {
                          if (!editingId || !newProductName.trim()) return
                          setSavingProduct(true)
                          try {
                            const res = await fetch('/api/admin/products', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              credentials: 'include',
                              body: JSON.stringify({
                                business_id: editingId,
                                name: newProductName.trim(),
                                price: Number(newProductPrice) || 0,
                                description: newProductDesc.trim(),
                                image_url: newProductImage.trim(),
                                status: 'active',
                              }),
                            })
                            const data = await res.json()
                            if (data.item) {
                              setEditProducts(prev => [...prev, data.item])
                              setNewProductName('')
                              setNewProductPrice('')
                              setNewProductDesc('')
                              setNewProductImage('')
                            }
                          } catch {}
                          setSavingProduct(false)
                        }}
                        className="btn-primary h-8 px-4 text-xs font-semibold"
                      >
                        {savingProduct ? 'Adding…' : 'Add Product'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {formError && <p className="text-red-500 text-xs font-medium">{formError}</p>}
            </form>
          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-gray-100 shrink-0 bg-white/95">
            {reviewQueue.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => advanceReview(1)}
                  disabled={saving || reviewBusy}
                  className="btn-secondary h-10 px-4 text-xs font-semibold"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => saveEdit(false)}
                  disabled={saving || reviewBusy}
                  className="btn-secondary h-10 px-4 text-xs font-semibold"
                >
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={handleApproveAndNext}
                  disabled={saving || reviewBusy}
                  className="btn-primary h-10 px-5 text-xs font-semibold"
                >
                  {reviewBusy ? 'Approving…' : editingVerified ? 'Save & next →' : 'Approve & next →'}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={closeEdit} className="btn-secondary h-10 px-4 text-xs font-semibold">Cancel</button>
                <button type="submit" form="edit-business-form" disabled={saving} className="btn-primary h-10 px-5 text-xs font-semibold">
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
              </>
            )}
          </div>
        </div>
        </div>
      )}

      {siteBusiness && (
        <AdminSiteEditor
          business={siteBusiness}
          onClose={() => { setSiteBusiness(null); refresh() }}
          onEditListing={() => { const b = siteBusiness; setSiteBusiness(null); if (b) openEdit(b) }}
        />
      )}

      <AdminSectionHeader
        title="Business Listings"
        subtitle={`${stats.total} total, ${stats.verified} verified, ${stats.pending} pending approval, ${stats.newThisWeek} new this week`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {stats.pending > 0 && (
              <button
                onClick={() => startReview(businesses.filter(b => !b.verified).map(b => b.id))}
                className="btn-secondary h-10 px-4 text-xs sm:text-sm font-semibold"
              >
                Review {stats.pending} pending
              </button>
            )}
            <button onClick={() => setShowAddModal(true)} className="btn-primary h-10 px-4 text-xs sm:text-sm font-semibold flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span>Add Business</span>
            </button>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Search listings by name, category, or city..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input-field pl-10 text-sm py-2.5"
          />
        </div>          <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
          {(['all', 'verified', 'pending'] as const).map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`h-11 px-4 rounded-2xl text-xs font-semibold transition-all ${
                filterStatus === status
                  ? 'bg-whatsapp-500 text-white shadow-md'
                  : 'bg-white border border-gray-200/80 text-text-secondary hover:bg-surface'
              }`}
            >
              {status === 'all' ? 'All' : status === 'verified' ? 'Verified' : 'Pending'}
            </button>
          ))}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`h-11 px-4 rounded-2xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              showFilters || hasActiveFilters
                ? 'bg-whatsapp-500 text-white shadow-md'
                : 'bg-white border border-gray-200/80 text-text-secondary hover:bg-surface'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
            </svg>
            Filters
            {hasActiveFilters && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="neo-card p-4 space-y-4 animate-slide-down">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-primary">Filters & Sort</h3>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="text-xs text-whatsapp-600 font-semibold hover:underline">
                Clear all
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-1 block">Sort by</label>
              <select value={sortBy} onChange={e => setSortBy(e.target.value as SortOption)} className="input-field text-xs py-2 w-full">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name-asc">Name A→Z</option>
                <option value="name-desc">Name Z→A</option>
                <option value="rating-desc">Highest rated</option>
                <option value="reviews-desc">Most reviews</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-1 block">Payment</label>
              <select value={filterPay} onChange={e => setFilterPay(e.target.value as typeof filterPay)} className="input-field text-xs py-2 w-full">
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="expired">Expired</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-1 block">Subscription</label>
              <select value={filterSubscription} onChange={e => setFilterSubscription(e.target.value as SubscriptionFilter)} className="input-field text-xs py-2 w-full">
                <option value="all">All</option>
                <option value="premium">Premium only</option>
                <option value="basic">Basic only</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-1 block">Data</label>
              <select value={filterSeed} onChange={e => setFilterSeed(e.target.value as typeof filterSeed)} className="input-field text-xs py-2 w-full">
                <option value="all">All listings</option>
                <option value="live">Real only</option>
                <option value="seeded">Demo / seeded only</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-1 block">Category</label>
              <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="input-field text-xs py-2 w-full">
                <option value="">All categories</option>
                {uniqueCategories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-1 block">City</label>
              <select value={filterCity} onChange={e => setFilterCity(e.target.value)} className="input-field text-xs py-2 w-full">
                <option value="">All cities</option>
                {uniqueCities.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}

      {dataLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => <SkeletonRow key={i} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="neo-card p-12 text-center">
          <div className="bg-whatsapp-50 w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 text-whatsapp-600">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <h2 className="text-base font-bold text-text-primary mb-1">No matching listings</h2>
          <p className="text-text-secondary text-xs max-w-sm mx-auto">
            {search || filterStatus !== 'all' ? 'Try refining your search query or status filter.' : 'Business listings will appear here when submitted.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-medium text-text-secondary">
              Showing {(page - 1) * PAGE_SIZE + 1}&ndash;{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} listings
            </p>
            <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer select-none">                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectPage}
                    className="w-4 h-4 accent-whatsapp-600 cursor-pointer"
                    aria-label="Select all listings on this page"
                  />
                  Select all on page ({pageIds.length})
                  {businesses.some(b => b.is_seed) && (
                    <button
                      type="button"
                      onClick={selectAllSeeded}
                      className="ml-2 text-whatsapp-700 hover:underline"
                    >
                      Select demo data
                    </button>
                  )}
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {paginated.map(b => (
              <div key={b.id} className="neo-card p-3.5 sm:p-4 flex flex-col gap-3 h-full">
                {/* Row 1: identity */}
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(b.id)}
                    onChange={() => toggleSelect(b.id)}
                    className="w-4 h-4 accent-whatsapp-600 shrink-0 cursor-pointer"
                    aria-label={`Select ${b.name}`}
                  />
                  {b.logo_url ? (
                    <LogoImage src={b.logo_url} alt="" width={40} height={40} sizes="40px" className="w-10 h-10 rounded-xl object-cover shrink-0 ring-1 ring-gray-100" />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-whatsapp-100 to-whatsapp-200 flex items-center justify-center shrink-0 border border-whatsapp-300/40">
                      <span className="text-xs font-bold text-whatsapp-800">{b.name.charAt(0)}</span>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="font-bold text-text-primary text-sm truncate">{b.name}</h3>
                      {b.is_seed && (
                        <span className="shrink-0 rounded-full bg-gray-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gray-600" title="Created by the demo seed script">
                          Demo
                        </span>
                      )}
                      {b.verified && (
                        <span className="badge-verified shrink-0">
                          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M23 12L21.2 14.5L21.5 17.5L18.7 18.7L17.5 21.5L14.5 21.2L12 23L9.5 21.2L6.5 21.5L5.3 18.7L2.5 17.5L2.8 14.5L1 12L2.8 9.5L2.5 6.5L5.3 5.3L6.5 2.5L9.5 2.8L12 1L14.5 2.8L17.5 2.5L18.7 5.3L21.5 6.5L21.2 9.5Z" fill="#0095F6" stroke="white" strokeWidth="0.8" />
                            <path d="M9.5 15.5L7 13L5.5 14.5L9.5 18.5L18.5 9.5L17 8L9.5 15.5Z" fill="white" />
                          </svg>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary truncate mt-0.5">
                      {[b.category?.slice(0, 2).join(', '), b.city || b.location].filter(Boolean).join(' · ')}
                    </p>
                    {b.requested_category && (
                      <p className="text-[11.5px] text-amber-700 truncate mt-0.5" title="What the owner typed — confirm or make it its own category">
                        Owner said: {b.requested_category}
                      </p>
                    )}
                  </div>
                </div>

                {/* Row 2: meta pills — full-width, no overlap with the action bar */}
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1.5 text-[10px] text-text-secondary min-w-0">
                  {(b as { business_id?: string }).business_id && (
                    <span className="font-mono">{(b as { business_id: string }).business_id}</span>
                  )}
                  {(b as { username?: string }).username && (
                    <span className="truncate max-w-[9rem] sm:max-w-none">@{(b as { username: string }).username}</span>
                  )}
                  {/* Colour code: green = a short link is stored and used in
                      messages, amber = the listing still shares a long URL. */}
                  <button
                    type="button"
                    onClick={() => openShortLink(b)}
                    title={b.short_url ? `Short link: ${b.short_url}` : 'Add a short link for this listing'}
                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold ${
                      b.short_url ? 'bg-whatsapp-50 text-whatsapp-800' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {b.short_url ? '🔗 Short ✓' : '🔗 No short link'}
                  </button>
                  {/* Who made the last verification decision, and whether Meta
                      accepted the WhatsApp message that told the owner. */}
                  {verifications[b.id] && (() => {
                    const v = verifications[b.id]
                    const delivery =
                      v.notify_channel === 'none'
                        ? 'no message sent'
                        : v.notify_channel === 'unknown'
                          ? 'delivery not recorded'
                          : v.notify_ok
                            ? 'message ✓'
                            : 'message failed'
                    const negative = v.action === 'unverified' || v.action === 'rejected'
                    return (
                      <span
                        title={`${ACTION_LABELS[v.action] || v.action} by ${v.actor} on ${shortDate(v.created_at)} — WhatsApp: ${delivery}`}
                        className={`inline-flex max-w-full items-center gap-1 truncate rounded-full px-1.5 py-0.5 font-semibold ${
                          negative ? 'bg-amber-50 text-amber-700' : 'bg-whatsapp-50 text-whatsapp-800'
                        }`}
                      >
                        {ACTION_LABELS[v.action] || v.action} by {v.actor || 'admin'} · {shortDate(v.created_at)} · {delivery}
                      </span>
                    )
                  })()}
                  {/* Payment status: inline override so the admin can make a stuck
                      listing live without hunting through Subscriptions. */}
                  <span className="relative inline-flex items-center">
                    <select
                      value={(b as { payment_status?: string }).payment_status || 'active'}
                      onChange={e => handleSetPayment(b.id, e.target.value)}
                      disabled={payBusyId === b.id}
                      title="Override payment status — only 'active' shows in public search"
                      className={`appearance-none pl-2 pr-6 py-0.5 rounded-full font-bold text-[10px] uppercase tracking-wide cursor-pointer border-0 outline-none transition-all disabled:opacity-50 ${
                        STATUS_STYLES[(b as { payment_status?: string }).payment_status || 'active'] || 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      <option value="active">Active ✓</option>
                      <option value="pending">Pending</option>
                      <option value="expired">Expired</option>
                      <option value="unpaid">Unpaid</option>
                    </select>
                    <svg className="absolute right-1.5 w-3 h-3 pointer-events-none opacity-60" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                    </svg>
                  </span>
                </div>

                {/* Row 3: actions — one clean line at every width */}
                <div className="grid grid-cols-4 gap-2 mt-auto">
                  {b.verified ? (
                    <button
                      onClick={() => handleToggleVerify(b.id, true)}
                      disabled={togglingId === b.id}
                      className="h-9 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-xl transition-all disabled:opacity-50"
                      title="Unverify business"
                    >
                      {togglingId === b.id ? '...' : 'Unverify'}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleToggleVerify(b.id, false)}
                      disabled={togglingId === b.id}
                      className="h-9 text-xs font-medium text-whatsapp-800 bg-whatsapp-100 hover:bg-whatsapp-200 rounded-xl transition-all disabled:opacity-50"
                      title="Approve business (also activates payment)"
                    >
                      {togglingId === b.id ? '...' : 'Approve'}
                    </button>
                  )}
                  <button
                    onClick={() => setSiteBusiness(b)}
                    className="h-9 text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-xl transition-all"
                    title="Edit this business's website"
                  >
                    Site
                  </button>
                  <button
                    onClick={() => {
                      setReviewQueue([])
                      setReviewIndex(-1)
                      openEdit(b)
                    }}
                    className="h-9 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all"
                    title="Edit business"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setConfirmDelete(b.id)}
                    disabled={deletingId === b.id}
                    className="h-9 flex items-center justify-center text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all disabled:opacity-50"
                    title="Delete listing"
                  >
                    {deletingId === b.id ? (
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1.5 mt-6 max-w-full overflow-x-auto pb-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-9 w-9 shrink-0 flex items-center justify-center rounded-xl border border-gray-200 text-text-secondary hover:bg-surface disabled:opacity-30 transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`h-9 w-9 shrink-0 rounded-xl text-xs font-semibold transition-all ${
                    p === page
                      ? 'bg-whatsapp-500 text-white shadow-sm'
                      : 'border border-gray-200 text-text-secondary hover:bg-surface'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="h-9 w-9 shrink-0 flex items-center justify-center rounded-xl border border-gray-200 text-text-secondary hover:bg-surface disabled:opacity-30 transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}