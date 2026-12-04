'use client'

import { useRef, useState } from 'react'
import { CircleAlert, CircleCheck, CloudUpload, ImagePlus, LoaderCircle, X } from 'lucide-react'

export interface UploadedImage {
  url: string
  name?: string
  luminance?: number
}

interface UploadTask {
  id: string
  displayName: string
  progress: number
  status: 'uploading' | 'done' | 'error'
  error?: string
}

interface ImageUploaderProps {
  endpoint: string
  onUploaded: (image: UploadedImage) => void
  fieldName?: string
  fields?: Record<string, string>
  multiple?: boolean
  accept?: string
  maxBytes?: number
  /** Maximum number of images allowed. Disables the picker at 0. */
  limit?: number
  label?: string
  hint?: string
  disabled?: boolean
  className?: string
  variant?: 'panel' | 'compact'
  onError?: (message: string) => void
}

const DEFAULT_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
const DEFAULT_MAX_BYTES = 6 * 1024 * 1024
const DEFAULT_QUALITY = 0.85

function compressImage(file: File, quality = DEFAULT_QUALITY): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Could not get canvas context'))
        ctx.drawImage(img, 0, 0)
        canvas.toBlob(
          (blob) => resolve(blob || new Blob([], { type: file.type })),
          file.type || 'image/jpeg',
          quality,
        )
      }
      img.src = e.target?.result as string
    }
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.readAsDataURL(file)
  })
}

function prettyFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '')
  const spaced = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!spaced) return 'Image'
  return spaced.replace(/\b[a-z]/g, letter => letter.toUpperCase())
}

function uploadWithProgress(
  endpoint: string,
  form: FormData,
  onProgress: (percent: number) => void,
): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', endpoint)
    xhr.responseType = 'json'

    xhr.upload.onprogress = event => {
      if (!event.lengthComputable || event.total === 0) return
      onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    }

    xhr.onload = () => {
      const data = xhr.response as
        | { url?: unknown; luminance?: unknown; name?: unknown; images?: unknown; error?: unknown }
        | null
      if (xhr.status >= 200 && xhr.status < 300) {
        const url =
          typeof data?.url === 'string'
            ? data.url
            : Array.isArray(data?.images) && typeof data.images[0] === 'string'
              ? data.images[0]
              : ''
        if (!url) {
          reject(new Error(typeof data?.error === 'string' ? data.error : 'Upload failed'))
          return
        }
        resolve({
          url,
          name: typeof data?.name === 'string' ? data.name : undefined,
          luminance: typeof data?.luminance === 'number' ? data.luminance : undefined,
        })
        return
      }
      reject(new Error(typeof data?.error === 'string' ? data.error : 'Upload failed'))
    }

    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'))
    xhr.onabort = () => reject(new Error('Upload cancelled'))
    xhr.send(form)
  })
}

/** Shared image picker for every admin/portal surface. Files upload in parallel,
 * each with its own progress bar, so a batch feels like Google Drive instead of
 * a frozen "Uploading…" button.
 */

export function ImageUploader({
  endpoint,
  onUploaded,
  fieldName = 'file',
  fields,
  multiple = false,
  accept = DEFAULT_ACCEPT,
  maxBytes = DEFAULT_MAX_BYTES,
  limit,
  label = 'Upload image',
  hint = 'PNG, JPEG, WebP or GIF · up to 6MB',
  disabled = false,
  className = '',
  variant = 'panel',
  onError,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [tasks, setTasks] = useState<UploadTask[]>([])
  const [dragging, setDragging] = useState(false)
  const uploading = tasks.some(task => task.status === 'uploading')
  const atLimit = typeof limit === 'number' && tasks.length >= (limit || 1)
  const blocked = disabled || atLimit

  function updateTask(id: string, patch: Partial<UploadTask>) {
    setTasks(previous => previous.map(task => (task.id === id ? { ...task, ...patch } : task)))
  }

  function dismissTask(id: string) {
    setTasks(previous => previous.filter(task => task.id !== id))
  }

  function report(message: string) {
    onError?.(message)
  }

  async function startUploads(selected: File[]) {
    if (!selected.length) return

    const allowed = typeof limit === 'number' ? limit : 1
    const slots = Math.max(0, allowed - tasks.length)
    const limited = multiple ? selected.slice(0, slots) : selected.slice(0, 1)
    const overflow = selected.length - limited.length
    if (overflow > 0) {
      report(
        slots === 0
          ? 'No more images can be added here.'
          : `Only ${slots} more image${slots === 1 ? '' : 's'} can be added — ${overflow} skipped.`,
      )
    }

    const valid: File[] = []
    const localErrors: UploadTask[] = []

    for (const file of limited) {
      if (!file.type.startsWith('image/')) {
        localErrors.push({
          id: `error-${file.name}-${Math.random().toString(36).slice(2, 7)}`,
          displayName: prettyFileName(file.name),
          progress: 0,
          status: 'error',
          error: 'Not an image file',
        })
        continue
      }
      if (file.size === 0) {
        localErrors.push({
          id: `error-${file.name}-${Math.random().toString(36).slice(2, 7)}`,
          displayName: prettyFileName(file.name),
          progress: 0,
          status: 'error',
          error: 'File is empty',
        })
        continue
      }
      // Compress large images to reduce upload size
      const compressed = file.size > maxBytes
        ? await compressImage(file, 0.7)
        : file
      if (compressed.size > maxBytes) {
        localErrors.push({
          id: `error-${file.name}-${Math.random().toString(36).slice(2, 7)}`,
          displayName: prettyFileName(file.name),
          progress: 0,
          status: 'error',
          error: `Too large after compression (max ${Math.round(maxBytes / (1024 * 1024))}MB)`,
        })
        continue
      }
      valid.push(compressed as File)
    }

    if (localErrors.length) {
      setTasks(previous => [...localErrors, ...previous])
      report(
        localErrors.length === 1
          ? localErrors[0].error || 'That file could not be used'
          : `${localErrors.length} files could not be used`,
      )
    }
    if (!valid.length) return

    const created = valid.map(file => ({
      id: `upload-${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      displayName: prettyFileName(file.name),
      progress: 0,
      status: 'uploading' as const,
    }))
    setTasks(previous => [...created, ...previous])

    await Promise.allSettled(
      valid.map(async (file, index) => {
        const task = created[index]
        const form = new FormData()
        for (const [key, value] of Object.entries(fields || {})) form.append(key, value)
        form.append(fieldName, file)

        try {
          const image = await uploadWithProgress(endpoint, form, percent => {
            updateTask(task.id, { progress: percent })
          })
          updateTask(task.id, { progress: 100, status: 'done' })
          onUploaded(image)
          window.setTimeout(() => dismissTask(task.id), 5000)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Upload failed'
          updateTask(task.id, { status: 'error', error: message })
          report(message)
        }
      }),
    )
  }

  function handleFiles(files: FileList | null) {
    if (!files || blocked) return
    void startUploads(Array.from(files))
    if (inputRef.current) inputRef.current.value = ''
  }

  const panel = variant === 'panel'
  const activeCount = tasks.filter(task => task.status === 'uploading').length
  const doneCount = tasks.filter(task => task.status === 'done').length
  const maxAllowed = typeof limit === 'number' ? limit : 1

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        role="button"
        tabIndex={blocked ? -1 : 0}
        aria-disabled={blocked}
        onClick={() => {
          if (!blocked) inputRef.current?.click()
        }}
        onKeyDown={event => {
          if (blocked) return
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={event => {
          if (blocked) return
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          if (blocked) return
          event.preventDefault()
          setDragging(false)
          handleFiles(event.dataTransfer.files)
        }}
        className={`group relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border bg-gradient-to-b from-white/95 to-white/70 text-left shadow-[0_8px_24px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl transition-all duration-200 ${
          panel ? 'px-4 py-4' : 'px-3.5 py-3'
        } ${
          dragging
            ? 'border-whatsapp-400 bg-whatsapp-50/80 ring-4 ring-whatsapp-500/10'
            : 'border-white/80 hover:-translate-y-0.5 hover:border-whatsapp-300/70 hover:shadow-[0_12px_30px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]'
        } ${blocked ? 'pointer-events-none opacity-55' : ''}`}
      >
        <span
          className={`relative flex shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-b from-whatsapp-50 to-white text-whatsapp-700 shadow-[0_4px_10px_rgba(18,140,126,0.16),inset_0_1px_0_white] ${
            panel ? 'h-12 w-12' : 'h-10 w-10'
          }`}
        >
          {uploading ? (
            <LoaderCircle className={`${panel ? 'h-5 w-5' : 'h-4 w-5'} animate-spin`} />
          ) : (
            <ImagePlus className={panel ? 'h-5 w-5' : 'h-4 w-4'} />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <span className="truncate">
              {atLimit
                ? 'All image slots are full'
                : uploading
                  ? `Uploading ${activeCount} file${activeCount === 1 ? '' : 's'}…`
                  : label}
            </span>
            {multiple && typeof limit === 'number' && (
              <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-text-secondary">
                {Math.max(0, limit - tasks.length)} left
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-text-secondary">
            {uploading ? `${doneCount} done · uploads run in parallel` : hint}
          </span>
        </span>

        {!uploading && !atLimit && (
          <CloudUpload
            className={`shrink-0 text-text-secondary/70 transition-colors group-hover:text-whatsapp-600 ${
              panel ? 'h-5 w-5' : 'h-4 w-4'
            }`}
          />
        )}</div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={blocked}
        className="hidden"
        onChange={event => handleFiles(event.target.files)}
      />

      {tasks.length > 0 && (
        <ul className="space-y-1.5" aria-live="polite">
          {tasks.map(task => (
            <li
              key={task.id}
              className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] ${
                task.status === 'error'
                  ? 'border-red-200/80 bg-red-50/80'
                  : task.status === 'done'
                    ? 'border-whatsapp-200/70 bg-whatsapp-50/70'
                    : 'border-gray-200/80 bg-white/80'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/90 shadow-sm">
                {task.status === 'uploading' && (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin text-whatsapp-600" />
                )}
                {task.status === 'done' && <CircleCheck className="h-3.5 w-3.5 text-whatsapp-600" />}
                {task.status === 'error' && <CircleAlert className="h-3.5 w-3.5 text-red-500" />}
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[11.5px] font-semibold text-text-primary">
                    {task.displayName}
                  </span>
                  <span className="shrink-0 text-[10px] font-medium text-text-secondary">
                    {task.status === 'uploading'
                      ? `${task.progress}%`
                      : task.status === 'done'
                        ? 'Added'
                        : 'Failed'}
                  </span>
                </span>
                {task.status === 'uploading' ? (
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-gray-200/80">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-whatsapp-400 to-whatsapp-600 transition-[width] duration-200 ease-out"
                      style={{ width: `${Math.max(4, task.progress)}%` }}
                    />
                  </span>
                ) : task.error ? (
                  <span className="mt-0.5 block truncate text-[10px] text-red-600">{task.error}</span>
                ) : (
                  <span className="mt-0.5 block h-1.5 rounded-full bg-whatsapp-200/70" />
                )}
              </span>

              <button
                type="button"
                onClick={() => dismissTask(task.id)}
                aria-label={`Dismiss ${task.displayName}`}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-black/5 hover:text-text-primary"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}</div>
  )
}