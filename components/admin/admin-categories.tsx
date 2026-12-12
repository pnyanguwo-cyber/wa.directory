'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Image as ImageIcon, Trash2 } from 'lucide-react'
import { ConfirmDialog, adminFetch, AdminSectionHeader } from './shared'
import { ImageUploader } from '@/components/image-uploader'
import { MAX_CATEGORY_COVERS } from '@/lib/category-covers'
import { CATEGORY_EMOJI_CHOICES, FALLBACK_CATEGORY_EMOJI, suggestCategoryEmoji } from '@/lib/category-emoji'

interface CategoryRow {
  id: string
  name: string
  icon: string
  keywords: string[]
  active: boolean
  special: boolean
  business_count: number
}

// One default website cover: sites in this category with no hero of their own
// pick one of these, so the admin never has to chase generated sites one by one.
interface CoverImage {
  name: string
  url: string
}

/**
 * The category emoji: a big preview that opens a palette, plus a free-text box
 * for any emoji that is not in the palette. The trade suggestion is offered as
 * a one-click fix when the current emoji does not fit the name.
 */
function EmojiPicker({
  value,
  onChange,
  suggested,
  label,
  hint,
}: {
  value: string
  onChange: (next: string) => void
  suggested?: string
  label: string
  hint?: string
}) {
  const [open, setOpen] = useState(false)
  const shown = value.trim() || FALLBACK_CATEGORY_EMOJI
  return (
    <div>
      <label className="text-xs font-medium text-text-secondary mb-1 block">{label}</label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-label="Choose emoji"
          aria-expanded={open}
          className="h-11 w-11 shrink-0 rounded-xl border border-gray-200 bg-white text-xl leading-none shadow-sm transition-colors hover:border-whatsapp-300 hover:bg-whatsapp-50"
        >
          {shown}
        </button>
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          className="input-field flex-1 text-sm"
          placeholder="Pick one below or paste your own"
          aria-label={`${label} value`}
          maxLength={16}
        />
        {suggested && suggested !== shown && (
          <button
            type="button"
            onClick={() => onChange(suggested)}
            className="btn-secondary h-11 shrink-0 px-3 text-[11px] font-semibold"
            title="Use the emoji that fits this trade"
          >
            Suggested {suggested}
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-sm">
          <div className="grid grid-cols-10 gap-0.5">
            {Array.from(new Set(CATEGORY_EMOJI_CHOICES)).map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onChange(emoji)
                  setOpen(false)
                }}
                className={`flex h-7 items-center justify-center rounded-lg text-base leading-none transition-colors hover:bg-whatsapp-50 ${
                  shown === emoji ? 'bg-whatsapp-100 ring-1 ring-whatsapp-400' : ''
                }`}
                aria-label={`Use ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
      {hint && <p className="mt-1 text-[11px] text-text-secondary">{hint}</p>}
    </div>
  )
}

export default function AdminCategories() {
  const router = useRouter()
  const [rows, setRows] = useState<CategoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [singleName, setSingleName] = useState('')
  const [singleIcon, setSingleIcon] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<CategoryRow | null>(null)
  const [editing, setEditing] = useState<CategoryRow | null>(null)
  const [editName, setEditName] = useState('')
  const [editIcon, setEditIcon] = useState('')
  const [editKeywords, setEditKeywords] = useState('')
  const [editSpecial, setEditSpecial] = useState(false)
  const [coversFor, setCoversFor] = useState<CategoryRow | null>(null)
  const [covers, setCovers] = useState<CoverImage[]>([])
  const [coversLoading, setCoversLoading] = useState(false)
  const [coversMessage, setCoversMessage] = useState('')
  // New categories are reviewed one at a time, like the mass-upload queue: the
  // paste creates them, then each opens here for its emoji and keywords
  // without closing the editor in between.
  const [reviewQueue, setReviewQueue] = useState<CategoryRow[]>([])
  const [reviewIndex, setReviewIndex] = useState(-1)

  useEffect(() => {
    load()
  }, [])

  async function openCovers(row: CategoryRow) {
    setCoversFor(row)
    setCovers([])
    setCoversMessage('')
    setCoversLoading(true)
    const { ok, data } = await adminFetch(`/api/admin/category-images?category=${encodeURIComponent(row.name)}`)
    if (ok) setCovers(data.images || [])
    else setCoversMessage(data?.error || 'Could not load covers')
    setCoversLoading(false)
  }

  function coverUploaded(image: { url: string; name?: string }) {
    const name = image.name || image.url.split('/').pop() || image.url
    setCovers(previous =>
      previous.some(item => item.name === name) ? previous : [...previous, { name, url: image.url }],
    )
    setCoversMessage('')
  }

  async function removeCover(image: CoverImage) {
    if (!coversFor) return
    const { ok, data } = await adminFetch('/api/admin/category-images', {
      method: 'DELETE',
      body: JSON.stringify({ category: coversFor.name, name: image.name }),
    })
    if (!ok) {
      setCoversMessage(data?.error || 'Could not remove that cover')
      return
    }
    setCovers(previous => previous.filter(item => item.name !== image.name))
  }

  async function load(): Promise<CategoryRow[]> {
    const { ok, status, data } = await adminFetch('/api/admin/categories')
    if (!ok) {
      if (status === 401) router.push('/admin-login')
      return []
    }
    const list = (data.categories || []) as CategoryRow[]
    setRows(list)
    setLoading(false)
    return list
  }

  function closeEdit() {
    setEditing(null)
    setReviewQueue([])
    setReviewIndex(-1)
  }

  function openEditAt(index: number) {
    const row = reviewQueue[index]
    if (!row) {
      closeEdit()
      return
    }
    setReviewIndex(index)
    openEdit(row)
  }

  function startReview(list: CategoryRow[]) {
    if (!list.length) return
    setReviewQueue(list)
    setReviewIndex(0)
    openEdit(list[0])
  }

  function advanceReview(direction: 1 | -1) {
    const index = reviewIndex + direction
    if (index < 0) return
    if (index >= reviewQueue.length) {
      closeEdit()
      return
    }
    openEditAt(index)
  }

  /** Open the editor on whatever was just created, in the order it was added. */
  async function reviewAdded(addedNames: unknown) {
    const names = Array.isArray(addedNames) ? (addedNames as string[]) : []
    if (!names.length) return
    const fresh = await load()
    const queue = names
      .map(name => fresh.find(row => row.name.toLowerCase() === String(name).toLowerCase()))
      .filter((row): row is CategoryRow => Boolean(row))
    startReview(queue)
  }

  async function addSingle(e: React.FormEvent) {
    e.preventDefault()
    if (!singleName.trim()) return
    setBusy(true)
    setMessage('')
    const { ok, data } = await adminFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ names: [singleName.trim()], icon: singleIcon.trim() || undefined }),
    })
    setBusy(false)
    if (!ok) {
      setMessage(data?.error || 'Failed to add')
      return
    }
    setSingleName('')
    setSingleIcon('')
    setMessage(`Added ${data.added}, skipped ${data.skipped}`)
    reviewAdded(data.added_names)
  }

  async function addBulk(e: React.FormEvent) {
    e.preventDefault()
    const names = bulkText.split('\n').map(s => s.trim()).filter(Boolean)
    if (names.length === 0) return
    setBusy(true)
    setMessage('')
    const { ok, data } = await adminFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ names }),
    })
    setBusy(false)
    if (!ok) {
      setMessage(data?.error || 'Failed to add')
      return
    }
    setBulkText('')
    setMessage(`Added ${data.added}, skipped ${data.skipped}`)
    reviewAdded(data.added_names)
  }

  async function toggleActive(row: CategoryRow) {
    const { ok } = await adminFetch('/api/admin/categories', {
      method: 'PATCH',
      body: JSON.stringify({ id: row.id, active: !row.active }),
    })
    if (ok) load()
  }

  function openEdit(row: CategoryRow) {
    setEditing(row)
    setEditName(row.name)
    setEditIcon(row.icon)
    setEditKeywords((row.keywords || []).join(', '))
    setEditSpecial(!!row.special)
  }

  async function saveCategory(closeAfter = true, advance = false): Promise<boolean> {
    if (!editing) return false
    setBusy(true)
    setMessage('')
    const { ok, data } = await adminFetch('/api/admin/categories', {
      method: 'PATCH',
      body: JSON.stringify({
        id: editing.id,
        name: editName.trim(),
        icon: editIcon.trim() || '📋',
        keywords: editKeywords.split(',').map(s => s.trim()).filter(Boolean),
        special: editSpecial,
      }),
    })
    setBusy(false)
    if (!ok) {
      setMessage(data?.error || 'Failed to save')
      return false
    }
    if (closeAfter) {
      closeEdit()
      load()
      return true
    }
    // Review mode: a plain save leaves this category open for more edits;
    // "Save & next" slides to the following new one.
    if (advance) {
      const nextIndex = reviewIndex + 1
      if (nextIndex < reviewQueue.length) {
        setReviewIndex(nextIndex)
        openEdit(reviewQueue[nextIndex])
      } else {
        closeEdit()
      }
    }
    load()
    return true
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    // Enter during a review batch saves in place instead of closing the window.
    void saveCategory(reviewQueue.length === 0)
  }

  function saveAndNext(e?: React.FormEvent) {
    e?.preventDefault()
    void saveCategory(false, true)
  }

  async function removeCategory(row: CategoryRow) {
    setConfirmDelete(null)
    const { ok, data } = await adminFetch('/api/admin/categories', {
      method: 'DELETE',
      body: JSON.stringify({ id: row.id }),
    })
    if (!ok) {
      setMessage(data?.error || 'Failed to delete')
      return
    }
    setMessage(`Deleted "${row.name}" and removed it from businesses`)
    load()
  }

  return (
    <div className="space-y-6">
      {confirmDelete && (
        <ConfirmDialog
          message={`Delete category "${confirmDelete.name}"? It will be removed from ${confirmDelete.business_count} business listing${confirmDelete.business_count !== 1 ? 's' : ''}.`}
          onConfirm={() => removeCategory(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-slide-up border border-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-text-primary">
                  {reviewQueue.length > 0 ? `Review ${reviewIndex + 1} of ${reviewQueue.length}` : 'Edit Category'}
                </h2>
                {reviewQueue.length > 0 && (
                  <p className="truncate text-[11px] text-text-secondary">
                    {editName || 'New category'} — save one and the next opens in place.
                  </p>
                )}
              </div>
              {reviewQueue.length > 0 && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => advanceReview(-1)}
                    disabled={reviewIndex <= 0}
                    className="btn-secondary h-8 px-2.5 text-[11px] font-semibold disabled:opacity-40"
                    aria-label="Previous category"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => advanceReview(1)}
                    disabled={reviewIndex >= reviewQueue.length - 1}
                    className="btn-secondary h-8 px-2.5 text-[11px] font-semibold disabled:opacity-40"
                    aria-label="Next category"
                  >
                    →
                  </button>
                </div>
              )}
            </div>
            <form onSubmit={saveEdit} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-text-secondary mb-1 block">Name</label>
                <input value={editName} onChange={e => setEditName(e.target.value)} className="input-field text-sm" required />
              </div>
              <EmojiPicker
                label="Icon (emoji)"
                value={editIcon}
                onChange={setEditIcon}
                suggested={suggestCategoryEmoji(editName)}
                hint="The emoji shown beside this category everywhere in the directory."
              />
              <div>
                <label className="text-xs font-medium text-text-secondary mb-1 block">Keywords (comma separated)</label>
                <textarea value={editKeywords} onChange={e => setEditKeywords(e.target.value)} rows={3} className="input-field text-sm resize-none" placeholder="cakes, bread, pastry..." />
              </div>
              <label className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editSpecial}
                  onChange={e => setEditSpecial(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span className="text-sm font-medium text-text-primary">★ Yellow Pages</span>
                <span className="text-[11px] text-text-secondary">Special public-service listing (police, fire, government…): renders with the yellow card treatment</span>
              </label>
              <div className="flex flex-wrap gap-2.5 justify-end pt-2">
                <button type="button" onClick={closeEdit} className="btn-secondary h-10 px-4 text-xs font-semibold">
                  {reviewQueue.length > 0 ? 'Close' : 'Cancel'}
                </button>
                {reviewQueue.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => saveCategory(false)}
                      disabled={busy}
                      className="btn-secondary h-10 px-4 text-xs font-semibold"
                    >
                      {busy ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => saveAndNext()}
                      disabled={busy}
                      className="btn-primary h-10 px-5 text-xs font-semibold"
                    >
                      {busy ? 'Saving...' : 'Save & next →'}
                    </button>
                  </>
                ) : (
                  <button type="submit" disabled={busy} className="btn-primary h-10 px-5 text-xs font-semibold">{busy ? 'Saving...' : 'Save'}</button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {coversFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="max-h-[90vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-3xl border border-white bg-white/95 p-6 shadow-2xl backdrop-blur-xl animate-slide-up">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-text-primary">
                    Website covers — {coversFor.icon} {coversFor.name}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      covers.length >= MAX_CATEGORY_COVERS
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-whatsapp-200 bg-whatsapp-50 text-whatsapp-700'
                    }`}
                  >
                    {covers.length} of {MAX_CATEGORY_COVERS}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-text-secondary">
                  Generated sites in this category borrow one of these covers, picked per site. Owners who upload
                  their own hero always keep it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoversFor(null)}
                className="btn-secondary h-9 shrink-0 px-3 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <ImageUploader
              endpoint="/api/admin/category-images"
              fieldName="files"
              fields={{ category: coversFor.name }}
              multiple
              maxBytes={6 * 1024 * 1024}
              limit={Math.max(0, MAX_CATEGORY_COVERS - covers.length)}
              disabled={coversLoading}
              label="Add cover images"
              hint={`Up to ${MAX_CATEGORY_COVERS} covers · PNG, JPEG, WebP or GIF · 6MB each`}
              onUploaded={coverUploaded}
              onError={setCoversMessage}
            />

            {coversMessage && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium text-red-700">
                {coversMessage}
              </p>
            )}

            {coversLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[1, 2, 3].map(i => (
                  <div key={i} className="skeleton aspect-video w-full rounded-xl" />
                ))}
              </div>
            ) : covers.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-gray-200 bg-surface/50 px-4 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white text-text-secondary shadow-sm">
                  <ImageIcon className="h-4 w-4" />
                </span>
                <p className="text-xs font-semibold text-text-primary">No covers yet</p>
                <p className="max-w-sm text-[11px] text-text-secondary">
                  Sites in this category fall back to the built-in photo until you add a cover.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {covers.map(image => (
                  <div
                    key={image.name}
                    className="group relative overflow-hidden rounded-2xl border border-gray-200/80 bg-white p-1.5 shadow-[0_6px_18px_rgba(15,23,42,0.08),inset_0_1px_0_white]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.url}
                      alt=""
                      className="aspect-video w-full rounded-xl object-cover"
                    />
                    <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-between rounded-lg bg-gradient-to-t from-black/55 to-transparent px-2 py-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="truncate text-[10px] font-semibold text-white">Category cover</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCover(image)}
                      aria-label="Remove cover"
                      className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg border border-white/30 bg-black/55 text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <AdminSectionHeader
        title="Categories"
        subtitle={`${rows.length} categories, ${rows.filter(r => r.active).length} active`}
      />

      {message && (
        <p className="text-xs text-whatsapp-700 bg-whatsapp-50 border border-whatsapp-200 rounded-xl px-4 py-2.5 animate-fade-in">{message}</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={addSingle} className="neo-card p-4 space-y-3">
          <h3 className="text-sm font-bold text-text-primary">Add One</h3>
          <div className="flex gap-2">
            <input
              value={singleName}
              onChange={e => setSingleName(e.target.value)}
              className="input-field text-sm flex-1"
              placeholder="e.g. Solar Installation"
            />
            <button type="submit" disabled={busy || !singleName.trim()} className="btn-primary h-11 px-4 text-xs font-semibold shrink-0">Add</button>
          </div>
          <EmojiPicker
            label="Emoji"
            value={singleIcon}
            onChange={setSingleIcon}
            suggested={suggestCategoryEmoji(singleName)}
            hint="Leave it empty and the closest trade emoji is picked for you — you can change it here or in the review window that opens after adding."
          />
        </form>

        <form onSubmit={addBulk} className="neo-card p-4 space-y-3">
          <h3 className="text-sm font-bold text-text-primary">Add in Bulk</h3>
          <textarea
            value={bulkText}
            onChange={e => setBulkText(e.target.value)}
            rows={3}
            className="input-field text-sm resize-none"
            placeholder={'One category per line, e.g.:\nSolar Installation\nPest Control\nFitness & Gyms'}
          />
          <button type="submit" disabled={busy} className="btn-primary h-10 px-4 text-xs font-semibold w-full">
            {busy ? 'Adding...' : `Add ${bulkText.split('\n').filter(s => s.trim()).length || 0} Categories`}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-14 w-full rounded-xl" />)}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-center text-text-secondary text-sm py-10">No categories yet.</p>
      ) : (
        <div className="neo-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-text-secondary border-b border-gray-100">
                <th className="px-3 py-3 font-semibold sm:px-4">Category</th>
                <th className="px-4 py-3 font-semibold hidden sm:table-cell">Keywords</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Used by</th>
                <th className="px-3 py-3 font-semibold sm:px-4">Covers</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} className="border-b border-gray-50 last:border-0 hover:bg-surface/50 transition-colors">
                  <td className="px-3 py-3 sm:px-4">
                    <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                      <button
                        onClick={() => openEdit(r)}
                        title="Change this category's emoji"
                        className="rounded-lg px-1 text-base leading-none transition-colors hover:bg-whatsapp-50"
                        aria-label={`Change the emoji for ${r.name}`}
                      >
                        {r.icon || FALLBACK_CATEGORY_EMOJI}
                      </button>
                      {r.name}
                    </span>
                    {!!r.special && <span className="badge-yellow-pages ml-2">YP</span>}
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell text-text-secondary text-xs max-w-[280px] truncate">
                    {(r.keywords || []).join(', ')}
                  </td>
                  <td className="hidden px-4 py-3 text-text-secondary sm:table-cell">{r.business_count}</td>
                  <td className="px-3 py-3 sm:px-4">
                    <button
                      onClick={() => openCovers(r)}
                      className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-text-primary transition-all hover:bg-whatsapp-50"
                    >
                      Manage
                    </button>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    <button
                      onClick={() => toggleActive(r)}
                      className={`text-xs font-semibold rounded-full px-2.5 py-1 transition-all ${
                        r.active ? 'bg-whatsapp-100 text-whatsapp-800' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {r.active ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap sm:px-4">
                    <button onClick={() => openEdit(r)} className="text-xs font-medium text-blue-700 hover:underline mr-3">Edit</button>
                    <button onClick={() => setConfirmDelete(r)} className="text-xs font-medium text-red-600 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}