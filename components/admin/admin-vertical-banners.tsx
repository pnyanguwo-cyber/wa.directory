'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Image as ImageIcon, Plus, Trash2 } from 'lucide-react'
import { ConfirmDialog, adminFetch, AdminSectionHeader } from './shared'
import { ImageUploader } from '@/components/image-uploader'

type BannerSide = 'left' | 'right' | 'auto'

interface VerticalBanner {
  id: string
  side: BannerSide
  title: string
  text: string
  link: string
  link_label: string
  image_url: string
  active: boolean
  created_at: string
}

const EMPTY = {
  side: 'auto' as BannerSide,
  title: '',
  text: '',
  link: '',
  link_label: 'Learn more',
  image_url: '',
  active: true,
}

const SIDE_LABEL: Record<BannerSide, string> = { auto: 'Auto', left: 'Left rail', right: 'Right rail' }

export default function AdminVerticalBanners() {
  const router = useRouter()
  const [banners, setBanners] = useState<VerticalBanner[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState({ ...EMPTY })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<VerticalBanner | null>(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const { ok, status, data } = await adminFetch('/api/admin/vertical-banners')
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      return
    }
    setBanners(data.banners || [])
    setLoading(false)
  }

  function resetForm() {
    setDraft({ ...EMPTY })
    setEditingId(null)
    setMessage('')
  }

  function startEdit(banner: VerticalBanner) {
    setDraft({
      side: banner.side,
      title: banner.title,
      text: banner.text,
      link: banner.link,
      link_label: banner.link_label || 'Learn more',
      image_url: banner.image_url,
      active: banner.active,
    })
    setEditingId(banner.id)
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!draft.title.trim() && !draft.text.trim() && !draft.image_url) {
      setMessage('Add a title, some text or an image first.')
      return
    }
    setBusy(true)
    setMessage('')
    const { ok, data } = await adminFetch('/api/admin/vertical-banners', {
      method: editingId ? 'PATCH' : 'POST',
      body: JSON.stringify(editingId ? { ...draft, id: editingId } : draft),
    })
    setBusy(false)
    if (!ok) {
      setMessage(data?.error || 'Could not save the banner')
      return
    }
    setBanners(data.banners || [])
    setMessage(editingId ? 'Banner updated.' : 'Banner created.')
    resetForm()
    router.refresh()
  }

  async function toggleActive(banner: VerticalBanner) {
    const { ok, data } = await adminFetch('/api/admin/vertical-banners', {
      method: 'PATCH',
      body: JSON.stringify({ id: banner.id, active: !banner.active }),
    })
    if (!ok) {
      setMessage(data?.error || 'Could not update the banner')
      return
    }
    setBanners(data.banners || [])
    router.refresh()
  }

  async function removeBanner(banner: VerticalBanner) {
    setConfirmDelete(null)
    const { ok, data } = await adminFetch('/api/admin/vertical-banners', {
      method: 'DELETE',
      body: JSON.stringify({ id: banner.id }),
    })
    if (!ok) {
      setMessage(data?.error || 'Could not delete the banner')
      return
    }
    setBanners(data.banners || [])
    if (editingId === banner.id) resetForm()
    setMessage('Banner deleted.')
    router.refresh()
  }

  return (
    <div className="space-y-5">
      {confirmDelete && (
        <ConfirmDialog
          message={`Delete the vertical banner "${confirmDelete.title || 'Untitled'}"? It will disappear from the home page immediately.`}
          onConfirm={() => removeBanner(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      <AdminSectionHeader
        title="Vertical banners"
        subtitle={`${banners.filter(banner => banner.active).length} live of ${banners.length}. Portrait ads sit beside the home page on wide screens and in a swipeable strip below the hero on smaller ones.`}
        action={
          editingId ? (
            <button type="button" onClick={resetForm} className="btn-secondary h-9 px-3 text-xs font-semibold">
              Cancel edit
            </button>
          ) : undefined
        }
      />

      {message && (
        <p className="rounded-xl border border-whatsapp-200 bg-whatsapp-50 px-4 py-2.5 text-xs text-whatsapp-700 animate-fade-in">
          {message}
        </p>
      )}

      <form onSubmit={submit} className="neo-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-text-primary">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl border border-white bg-gradient-to-b from-whatsapp-50 to-white text-whatsapp-700 shadow-sm">
              <Plus className="h-3.5 w-3.5" />
            </span>
            {editingId ? 'Edit vertical banner' : 'Create vertical banner'}
          </h3>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-bold text-text-secondary">
            Portrait · 9:16 recommended
          </span>
        </div>

        <div className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text-secondary">Title</label>
                <input
                  value={draft.title}
                  onChange={event => setDraft({ ...draft, title: event.target.value })}
                  className="input-field text-sm"
                  placeholder="e.g. Solar installation special"
                  maxLength={80}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text-secondary">Placement</label>
                <select
                  value={draft.side}
                  onChange={event => setDraft({ ...draft, side: event.target.value as BannerSide })}
                  className="input-field text-sm"
                >
                  <option value="auto">Auto (fills either rail)</option>
                  <option value="left">Left rail</option>
                  <option value="right">Right rail</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-text-secondary">Text</label>
              <textarea
                value={draft.text}
                onChange={event => setDraft({ ...draft, text: event.target.value })}
                rows={3}
                className="input-field resize-none text-sm"
                placeholder="Short offer or message shown over the image."
                maxLength={240}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text-secondary">Link (optional)</label>
                <input
                  value={draft.link}
                  onChange={event => setDraft({ ...draft, link: event.target.value })}
                  className="input-field text-sm"
                  placeholder="https://... or /list"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text-secondary">Button label</label>
                <input
                  value={draft.link_label}
                  onChange={event => setDraft({ ...draft, link_label: event.target.value })}
                  className="input-field text-sm"
                  placeholder="Learn more"
                  maxLength={40}
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-gray-200/80 bg-white/70 px-3 py-2.5 text-xs font-semibold text-text-primary shadow-sm">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={event => setDraft({ ...draft, active: event.target.checked })}
                className="h-4 w-4 accent-whatsapp-500"
              />
              Show this banner on the home page
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="submit" disabled={busy} className="btn-primary h-10 px-5 text-xs font-semibold">
                {busy ? 'Saving...' : editingId ? 'Update banner' : 'Create banner'}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm} className="btn-secondary h-10 px-4 text-xs font-semibold">
                  Cancel
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-text-secondary">Banner image</label>
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[220px] overflow-hidden rounded-2xl border border-white/80 bg-gradient-to-b from-gray-100 to-gray-200 shadow-[0_10px_28px_rgba(15,23,42,0.16),inset_0_1px_0_white]">
              {draft.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.image_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-text-secondary">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/90 shadow-sm">
                    <ImageIcon className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-semibold">No image yet</span>
                </div>
              )}
              {(draft.title || draft.text) && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3">
                  {draft.title && <p className="text-xs font-bold leading-tight text-white">{draft.title}</p>}
                  {draft.text && <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-white/85">{draft.text}</p>}
                  {draft.link && (
                    <span className="mt-1.5 inline-block rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold text-text-primary">
                      {draft.link_label || 'Learn more'}
                    </span>
                  )}
                </div>
              )}
            </div>
            <ImageUploader
              endpoint="/api/upload"
              variant="compact"
              label={draft.image_url ? 'Replace image' : 'Upload image'}
              hint="PNG, JPEG, WebP or GIF · 6MB max"
              onUploaded={image => {
                setMessage('')
                setDraft(current => ({ ...current, image_url: image.url }))
              }}
              onError={setMessage}
            />
            {draft.image_url && (
              <button
                type="button"
                onClick={() => setDraft(current => ({ ...current, image_url: '' }))}
                className="text-[11px] font-semibold text-red-600 hover:underline"
              >
                Remove image
              </button>
            )}
          </div>
        </div>
      </form>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map(index => (
            <div key={index} className="skeleton h-64 w-full rounded-2xl" />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-surface/50 px-5 py-10 text-center">
          <p className="text-sm font-semibold text-text-primary">No vertical banners yet</p>
          <p className="mt-1 text-xs text-text-secondary">Create one above — it will appear on the home page right away.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {banners.map(banner => (
            <div
              key={banner.id}
              className={`overflow-hidden rounded-2xl border bg-white/80 shadow-[0_8px_24px_rgba(15,23,42,0.08),inset_0_1px_0_white] transition-all ${
                banner.active ? 'border-whatsapp-200/70' : 'border-gray-200/80 opacity-80'
              }`}
            >
              <div className="relative aspect-[9/16] max-h-64 overflow-hidden bg-gradient-to-b from-gray-100 to-gray-200">
                {banner.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={banner.image_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <ImageIcon className="h-6 w-6 text-text-secondary/50" />
                  </div>
                )}
                <div className="absolute left-2 top-2 flex gap-1.5">
                  <span className="rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-bold text-white backdrop-blur-sm">
                    {SIDE_LABEL[banner.side]}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold backdrop-blur-sm ${
                      banner.active ? 'bg-whatsapp-500/90 text-white' : 'bg-black/55 text-white/80'
                    }`}
                  >
                    {banner.active ? 'Live' : 'Off'}
                  </span>
                </div>
                {(banner.title || banner.text) && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3">
                    {banner.title && <p className="text-xs font-bold leading-tight text-white">{banner.title}</p>}
                    {banner.text && <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-white/85">{banner.text}</p>}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <button
                  type="button"
                  onClick={() => toggleActive(banner)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                    banner.active ? 'bg-whatsapp-100 text-whatsapp-800' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {banner.active ? '● Live' : '○ Off'}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(banner)}
                    className="text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(banner)}
                    aria-label="Delete banner"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
