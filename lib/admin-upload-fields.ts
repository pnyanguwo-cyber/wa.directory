import { dedupeCategories } from './utils'

// Field whitelist shared by the mass-upload queue APIs. The client may edit
// any parsed value before approving, so every write goes through here: lengths
// are capped, categories deduped, and links must be http(s).

export interface UploadFields {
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
  // Optional; only set when the pasted text or the reviewer supplied one.
  email: string
  website: string
  logo_url: string
  images: string[]
  website_short_url: string
}

export const UPLOAD_FIELD_KEYS: (keyof UploadFields)[] = [
  'name',
  'phone',
  'owner_phone',
  'voice_phone',
  'whatsapp_username',
  'categories',
  'city',
  'area',
  'bio',
  'price_range',
  'address',
  'email',
  'website',
  'logo_url',
  'images',
  'website_short_url',
]

const LIMITS: Record<string, number> = {
  name: 120,
  phone: 40,
  owner_phone: 40,
  voice_phone: 40,
  whatsapp_username: 60,
  city: 80,
  area: 80,
  bio: 700,
  price_range: 40,
  address: 200,
  email: 120,
  website: 300,
  logo_url: 500,
}

export function emptyUploadFields(): UploadFields {
  return {
    name: '',
    phone: '',
    owner_phone: '',
    voice_phone: '',
    whatsapp_username: '',
    categories: [],
    city: '',
    area: '',
    bio: '',
    price_range: '',
    address: '',
    email: '',
    website: '',
    logo_url: '',
    images: [],
    website_short_url: '',
  }
}

/** Accept a bare domain, insist on http(s) for anything that is kept. */
export function normalizeHttpUrl(value: unknown): string {
  const trimmed = String(value || '').trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 600)
  if (/^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i.test(trimmed)) return `https://${trimmed}`
  return ''
}

function text(value: unknown, max: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function imageList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const entry of value) {
    const url = normalizeHttpUrl(entry)
    if (url && !out.includes(url)) out.push(url)
    if (out.length >= 8) break
  }
  return out
}

/**
 * Merge submitted values over `base`. Only whitelisted keys are read, so a
 * caller cannot smuggle `business_id`, `status` or any other column through the
 * editor.
 */
export function sanitizeUploadFields(input: unknown, base?: Partial<UploadFields>): UploadFields {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const current: UploadFields = { ...emptyUploadFields(), ...(base || {}) }

  for (const key of UPLOAD_FIELD_KEYS) {
    if (!(key in source) || source[key] === undefined) continue
    const value = source[key]
    if (key === 'categories') {
      current.categories = dedupeCategories(value)
      continue
    }
    if (key === 'images') {
      current.images = imageList(value)
      continue
    }
    if (key === 'email') {
      // Keep a real address or nothing — never a half-typed fragment.
      current.email = (String(value).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || '').slice(0, 120)
      continue
    }
    if (key === 'website' || key === 'logo_url' || key === 'website_short_url') {
      const url = normalizeHttpUrl(value)
      if (key === 'logo_url') current.logo_url = url
      else if (key === 'website_short_url') current.website_short_url = url
      else current.website = url
      continue
    }
    current[key] = text(value, LIMITS[key] || 120)
  }

  // The first image is the listing logo; keep the two in step unless the
  // reviewer deliberately picked a different logo.
  if (current.images.length && !current.logo_url) current.logo_url = current.images[0]
  return current
}

export interface QueuedProduct {
  image_url: string
  name: string
  price: number
}

/**
 * Products the reviewer created from the uploaded photos. A photo becomes a
 * product only when it has a name; empty rows stay gallery images. The image
 * must be one of the entry's own uploads, so this cannot attach someone else's
 * picture to the new shop.
 */
export function sanitizeQueuedProducts(input: unknown, images: string[]): QueuedProduct[] {
  if (!Array.isArray(input)) return []
  const allowed = new Set(images)
  const out: QueuedProduct[] = []

  for (const entry of input) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    const imageUrl = normalizeHttpUrl(row.image_url)
    if (!imageUrl || !allowed.has(imageUrl)) continue
    const name = text(row.name, 120)
    if (!name) continue
    const price = Number(row.price)
    out.push({
      image_url: imageUrl,
      name,
      // 0 is allowed: a shop shelf item can be "ask for price".
      price: Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : 0,
    })
    if (out.length >= 12) break
  }

  return out
}
