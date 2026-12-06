// Shared validation for the auto-website settings. Both the owner portal and
// the admin portal write the same columns, so the whitelists live here rather
// than being copied into each route.
import { SITE_DESIGNS, SITE_FONTS } from '@/lib/site-design'
import { WEBSITE_THEMES } from '@/registry/websites'
import { ORIENTATIONS } from '@/lib/site-view'
import type { SiteContentBlocks } from '@/types'

export const MAX_TEXT = 2000
export const MAX_EMAIL = 320

// Whitelisted per-section theme keys; values must be '' (default) or strict #RRGGBB.
const DESIGN_KEYS: string[] = [...SITE_DESIGNS.map(d => d.key), ...Object.keys(WEBSITE_THEMES)]
const FONT_KEYS: string[] = SITE_FONTS.map(f => f.key)
export const THEME_KEYS = ['header', 'hero', 'shop', 'contact', 'accent', 'design', 'font', 'orientation', 'overlay', 'headerStyle'] as const
export type ThemeKey = (typeof THEME_KEYS)[number]
const HEX_KEYS = ['header', 'hero', 'shop', 'contact', 'accent'] as const
const HEX_RE = /^#[0-9a-fA-F]{6}$/

export function parseSiteTheme(input: unknown): Record<ThemeKey, string> | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null
  const src = input as Record<string, unknown>
  const out: Record<ThemeKey, string> = { header: '', hero: '', shop: '', contact: '', accent: '', design: '', font: '', orientation: '', overlay: '', headerStyle: '' }
  let touched = false
  for (const key of THEME_KEYS) {
    const raw = src[key]
    if (typeof raw !== 'string') continue
    const v = raw.trim()
    if (key === 'design' && (v === '' || DESIGN_KEYS.includes(v))) {
      out[key] = v
      touched = true
    } else if (key === 'font' && (v === '' || FONT_KEYS.includes(v))) {
      out[key] = v
      touched = true
    } else if (key === 'orientation' && (v === '' || (ORIENTATIONS as readonly string[]).includes(v))) {
      out[key] = v
      touched = true
    } else if (key === 'headerStyle' && (v === '' || ['solid', 'glass', 'clear'].includes(v))) {
      out[key] = v
      touched = true
    } else if (key === 'overlay') {
      // 0-100 cover overlay strength; 50 leaves the automatic wash alone.
      const num = Number(v)
      if (v === '') {
        out[key] = ''
        touched = true
      } else if (Number.isFinite(num) && num >= 0 && num <= 100) {
        out[key] = String(Math.round(num))
        touched = true
      }
    } else if ((HEX_KEYS as readonly string[]).includes(key)) {
      if (v === '') {
        out[key] = ''
        touched = true
      } else if (HEX_RE.test(v)) {
        out[key] = v.toUpperCase()
        touched = true
      }
    }
    // Invalid values are dropped (left as default).
  }
  return touched ? out : null
}

// Whitelisted social keys; values must be '' (unset) or an https URL on the platform's domain.
export const SOCIAL_KEYS = ['twitter', 'instagram', 'facebook', 'linkedin', 'tiktok', 'youtube'] as const
export type SocialKey = (typeof SOCIAL_KEYS)[number]
const SOCIAL_DOMAINS: Record<SocialKey, string[]> = {
  twitter: ['twitter.com', 'x.com'],
  instagram: ['instagram.com'],
  facebook: ['facebook.com', 'fb.com'],
  linkedin: ['linkedin.com'],
  tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
}
const MAX_SOCIAL_URL = 200

export function parseSiteSocials(input: unknown): Record<SocialKey, string> | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null
  const src = input as Record<string, unknown>
  const out: Record<SocialKey, string> = { twitter: '', instagram: '', facebook: '', linkedin: '', tiktok: '', youtube: '' }
  let touched = false
  for (const key of SOCIAL_KEYS) {
    const raw = src[key]
    if (typeof raw !== 'string') continue
    const v = raw.trim().slice(0, MAX_SOCIAL_URL)
    if (v === '') {
      out[key] = ''
      touched = true
    } else if (/^https?:\/\//i.test(v)) {
      try {
        const host = new URL(v).hostname.replace(/^www\./, '').toLowerCase()
        if (SOCIAL_DOMAINS[key].some(d => host === d || host.endsWith(`.${d}`))) {
          out[key] = v
          touched = true
        }
      } catch {
        // Invalid URL: dropped (left as default).
      }
    }
  }
  return touched ? out : null
}

export function contentEmpty(c: SiteContentBlocks): boolean {
  return (
    !c.tagline &&
    !(c.faq && c.faq.length) &&
    !(c.hours && c.hours.length) &&
    !(c.gallery && c.gallery.length) &&
    !(c.visuals && Object.keys(c.visuals).length) &&
    !(c.sections && Object.keys(c.sections).length)
  )
}

/** Text/email fields the site editor writes, validated the same way everywhere. */
export function readSiteText(body: Record<string, unknown>) {
  return {
    site_hero: typeof body?.site_hero === 'string' ? body.site_hero.trim().slice(0, MAX_TEXT) : null,
    site_services: typeof body?.site_services === 'string' ? body.site_services.trim().slice(0, MAX_TEXT) : null,
    site_contact_email: typeof body?.site_contact_email === 'string' ? body.site_contact_email.trim().slice(0, MAX_EMAIL) : null,
    generate_site: typeof body?.generate_site === 'boolean' ? body.generate_site : null,
  }
}
