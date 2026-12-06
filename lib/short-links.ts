import { slugify } from './utils'
import { SITE_URL } from './site-url'

// Short-link helpers for the admin workflow.
//
// The team creates a shortcut on whatever shortener they use, but the alias is
// hard to invent consistently. The portal suggests a name derived from the
// listing ("harare-solar"), the admin copies it into the shortener, and pastes
// the finished URL back. Messages then prefer that URL.

const MAX_SHORT_URL = 300

/**
 * Accept `bit.ly/3abc`, `https://bit.ly/3abc` or a full https link, and return
 * a normalised URL. Anything without a real host and path is refused, so a
 * stray word pasted into the box cannot end up in an owner's message.
 */
export function normalizeShortUrl(value: unknown): string | null {
  const raw = String(value ?? '').trim()
  if (!raw || raw.length > MAX_SHORT_URL) return null
  if (/\s/.test(raw)) return null
  if (/^(javascript|data|file):/i.test(raw)) return null

  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!url.hostname.includes('.')) return null
    // A bare shortener domain is not a short link.
    if (!url.pathname.replace(/^\/+/, '')) return null
    return url.toString().replace(/\/+$/, '')
  } catch {
    return null
  }
}

/** Trim a slug at a hyphen boundary so the suggested name stays readable. */
export function shortenSlug(value: string, max: number): string {
  const slug = (value || '').replace(/^-+|-+$/g, '')
  if (slug.length <= max) return slug
  const cut = slug.slice(0, max)
  const boundary = cut.lastIndexOf('-')
  return (boundary > 6 ? cut.slice(0, boundary) : cut).replace(/-+$/, '')
}

/**
 * Copyable alias suggestions, best first: the listing slug, the username, the
 * slug plus city, the slug plus a country hint. The caller lets the admin cycle
 * through them when a shortener says the name is taken.
 */
export function suggestShortNames(biz: {
  name?: string | null
  slug?: string | null
  city?: string | null
  username?: string | null
}): string[] {
  const base = shortenSlug(slugify(biz.slug || biz.name || '', 40), 24) || 'listing'
  const city = biz.city ? shortenSlug(slugify(biz.city, 16), 12) : ''
  const out: string[] = []
  const add = (value: string) => {
    if (value && !out.includes(value)) out.push(value)
  }

  add(base)
  if (biz.username) add(shortenSlug(slugify(biz.username, 30), 24))
  if (city) add(`${base}-${city}`.slice(0, 30).replace(/-+$/, ''))
  add(`${base}-zw`.slice(0, 28))
  return out
}

/**
 * The free shortcut every listing already has: /u/<username>. Used when no
 * external short link has been pasted in, so verification messages still point
 * at a short URL.
 */
export function internalShortUrl(biz: { username?: string | null }): string {
  const username = String(biz.username || '').trim()
  if (!username) return ''
  return `${SITE_URL}/u/${encodeURIComponent(username)}`
}
