import type { Business, SiteContentBlocks, SiteFaqEntry, SiteHoursEntry } from '@/types'
import { parseThemeSelection } from './site-view'

// Unsaved website edits travel from the portal editor to the preview iframe in
// the `draft` query parameter (URL-safe base64 JSON). The preview page applies
// them to the stored row in memory only, so a colour, tagline or photo shows up
// immediately without saving and without touching the live site.

export interface SitePreviewDraft {
  site_hero?: string
  site_services?: string
  site_contact_email?: string
  site_theme?: unknown
  site_socials?: Record<string, string>
  site_content?: SiteContentBlocks
}

const DAYS = new Set(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])
const SOCIAL_KEYS = new Set(['twitter', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'])
const MAX_DRAFT_CHARS = 16000

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

/** Image URLs only — the editor uploads to our storage, never inline data. */
function imageUrl(value: unknown): string {
  const raw = text(value, 500).trim()
  return /^https?:\/\//i.test(raw) ? raw : ''
}

function sanitizeHours(value: unknown): SiteHoursEntry[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .map(row => ({
      day: text(row.day, 12),
      open: text(row.open, 5),
      close: text(row.close, 5),
    }))
    .filter(row => DAYS.has(row.day))
    .slice(0, 7)
}

function sanitizeFaq(value: unknown): SiteFaqEntry[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .map(row => ({ q: text(row.q, 220), a: text(row.a, 800) }))
    .filter(row => row.q.trim() && row.a.trim())
    .slice(0, 8)
}

function sanitizeContent(value: unknown): SiteContentBlocks | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const visuals = (raw.visuals || {}) as Record<string, unknown>
  return {
    tagline: text(raw.tagline, 140),
    faq: sanitizeFaq(raw.faq),
    hours: sanitizeHours(raw.hours),
    gallery: Array.isArray(raw.gallery)
      ? raw.gallery.map(imageUrl).filter(Boolean).slice(0, 8)
      : [],
    visuals: {
      hero: imageUrl(visuals.hero),
      services: imageUrl(visuals.services),
      contact: imageUrl(visuals.contact),
    },
    // Section switches and text styles are re-validated by parseSiteContent
    // when the preview renders, so they can pass through as-is.
    sections:
      raw.sections && typeof raw.sections === 'object'
        ? (raw.sections as SiteContentBlocks['sections'])
        : undefined,
    textStyle:
      raw.textStyle && typeof raw.textStyle === 'object'
        ? (raw.textStyle as SiteContentBlocks['textStyle'])
        : undefined,
  }
}

export function decodeSitePreviewDraft(raw: string | null | undefined): SitePreviewDraft | null {
  if (!raw || raw.length > MAX_DRAFT_CHARS) return null
  try {
    const base64 = raw.replace(/-/g, '+').replace(/_/g, '/')
    const json = Buffer.from(base64, 'base64').toString('utf8')
    const parsed = JSON.parse(json) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return null

    const socialsRaw = (parsed.site_socials || {}) as Record<string, unknown>
    const socials: Record<string, string> = {}
    for (const [key, value] of Object.entries(socialsRaw)) {
      if (!SOCIAL_KEYS.has(key)) continue
      const url = text(value, 200).trim()
      if (/^https?:\/\//i.test(url)) socials[key] = url
    }

    return {
      site_hero: text(parsed.site_hero, 2000),
      site_services: text(parsed.site_services, 2000),
      site_contact_email: text(parsed.site_contact_email, 200),
      site_theme: parsed.site_theme,
      site_socials: socials,
      site_content: sanitizeContent(parsed.site_content),
    }
  } catch {
    return null
  }
}

/** Overlay a draft on the stored listing. Never persists anything. */
export function applySitePreviewDraft(business: Business, draft: SitePreviewDraft | null): Business {
  if (!draft) return business
  const next: Business = { ...business }
  if (typeof draft.site_hero === 'string') next.site_hero = draft.site_hero
  if (typeof draft.site_services === 'string') next.site_services = draft.site_services
  if (typeof draft.site_contact_email === 'string') next.site_contact_email = draft.site_contact_email
  if (draft.site_socials) next.site_socials = draft.site_socials as unknown as Business['site_socials']
  if (draft.site_theme) next.site_theme = parseThemeSelection(draft.site_theme) as unknown as Business['site_theme']
  if (draft.site_content) next.site_content = draft.site_content
  return next
}
