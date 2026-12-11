// Shared validation for the auto-website settings. Both the owner portal and
// the admin portal write the same columns, so the whitelists live here rather
// than being copied into each route.
import { SITE_DESIGN_KEYS, SITE_FONT_KEYS } from '@/lib/site-design'
import { WEBSITE_THEMES } from '@/registry/websites'
import { ORIENTATIONS } from '@/lib/site-view'
import type { SiteContentBlocks, SiteFontKey, SiteDesignKey } from '@/types'

export const MAX_TEXT = 2000
export const MAX_EMAIL = 320
export const FONT_KEYS_EXT: SiteFontKey[] = ['sans', 'serif', 'mono']

// Whitelisted per-section theme keys; values must be '' (default) or strict #RRGGBB.
const DESIGN_KEYS: string[] = [...SITE_DESIGN_KEYS, ...Object.keys(WEBSITE_THEMES)]
const FONT_KEYS: string[] = [...SITE_FONT_KEYS, ...FONT_KEYS_EXT]

// Re-exported from site-design (a pure module) so both server routes and the
// client editor share one ordering without importing server-only modules.
export { themeOrderFor } from '@/lib/site-design'

// Serialize theme selection into the site_theme JSON column.
export function siteThemeInput(selection: Record<string, unknown>): string {
  const { category, design, orientation, font, accent, header, hero, shop, contact, overlay, headerStyle, heroShade, heroName, scrollWords, scrollShow, enrollWords, enrollShow, enrollColor, enrollOutline } = selection
  // Normalize category to a cleaned string for theme ordering.
  const cleanCategory = typeof category === 'string' ? category.trim() : category ?? null
  return JSON.stringify({
    design,
    orientation,
    font,
    accent,
    header,
    hero,
    shop,
    contact,
    overlay,
    headerStyle,
    heroShade,
    heroName,
    scrollWords,
    scrollShow,
    enrollWords,
    enrollShow,
    enrollColor,
    enrollOutline,
    category: cleanCategory,
  })
}

// Parse a site_theme column into a normalized theme selection object.
export function siteThemeOutput(raw: unknown): Record<string, unknown> | null {
  const parsed = parseSiteTheme(raw)
  if (!parsed) return null
  return { ...parsed, category: parsed.design }
}

// Serialize a per-section text-style object into the site_content.theme textStyle key.
export function sectionTextStyleInput(style: unknown): string | null {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return null
  const obj = style as Record<string, unknown>
  const entry: Record<string, string> = {}
  let touched = false
  for (const key of Object.keys(obj)) {
    const val = obj[key]
    if (typeof val !== 'string') continue
    const v = val.trim()
    if (v.length === 0) continue
    entry[key] = v
    touched = true
  }
  return touched ? JSON.stringify(entry) : null
}

// Parse a per-section text-style JSON string into a normalized record.
export function sectionTextStyleOutput(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  const out: Record<string, string> = {}
  let touched = false
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val !== 'string') continue
    const v = val.trim()
    if (v.length > 0) {
      out[key] = v
      touched = true
    }
  }
  return touched ? out : null
}

// Serialize theme selection fields (section-level theme overrides) into the site_content.theme key.
export function themeSelectionInput(selection: unknown): string | null {
  if (!selection || typeof selection !== 'object' || Array.isArray(selection)) return null
  const obj = selection as Record<string, unknown>
  const entry: Record<string, string> = {}
  let touched = false
  for (const key of Object.keys(obj)) {
    const val = obj[key]
    if (typeof val !== 'string') continue
    const v = val.trim()
    if (v.length === 0) continue
    entry[key] = v
    touched = true
  }
  return touched ? JSON.stringify(entry) : null
}

// Parse a theme selection JSON string into a normalized record.
export function themeSelectionOutput(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  const out: Record<string, string> = {}
  let touched = false
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val !== 'string') continue
    const v = val.trim()
    if (v.length > 0) {
      out[key] = v
      touched = true
    }
  }
  return touched ? out : null
}

// Validate textStyle entries (used by both portal and admin routes).
export function validateTextStyleEntries(textStyle: unknown): string[] {
  const errors: string[] = [];
  if (!textStyle || typeof textStyle !== 'object' || Array.isArray(textStyle)) {
    return errors;
  }
  const obj = textStyle as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (typeof val !== 'string') {
      continue;
    }
    const v = val.trim();
    if (v.length === 0) {
      continue;
    }
    // Check that each value is in the allowed set (size, color, etc.).
    if (!['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'].includes(v)) {
      errors.push(`${key}: value '${v}' not in allowed sizes`);
    }
  }
  return errors;
}


export const THEME_KEYS = ['header', 'hero', 'shop', 'contact', 'accent', 'design', 'font', 'orientation', 'overlay', 'headerStyle', 'heroShade', 'heroName', 'scrollWords', 'scrollShow', 'enrollWords', 'enrollShow', 'enrollColor', 'enrollOutline'] as const
export type ThemeKey = (typeof THEME_KEYS)[number]
const HEX_KEYS = ['header', 'hero', 'shop', 'contact', 'accent'] as const
const HEX_RE = /^#[0-9a-fA-F]{6}$/

export function parseSiteTheme(input: unknown): Record<ThemeKey, string> | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null
  const src = input as Record<string, unknown>
  const out = {} as Record<ThemeKey, string>
  for (const key of THEME_KEYS) out[key] = ''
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
    } else if (key === 'heroShade') {
      if (v === '' || v === '1') {
        out[key] = v
        touched = true
      }
    } else if (key === 'heroName') {
      if (v === '' || v === 'keep' || v === 'remove') {
        out[key] = v
        touched = true
      }
    } else if (key === 'scrollWords') {
      if (typeof v === 'string') {
        out[key] = v.slice(0, 120)
        touched = true
      }
        } else if (key === 'scrollShow' || key === 'enrollShow') {
      if (v === '' || v === '1' || v === '0') {
        out[key] = v
        touched = true
      }
    } else if (key === 'enrollWords') {
      if (typeof v === 'string') {
        out[key] = v.slice(0, 120)
        touched = true
      }
    } else if (key === 'enrollColor' || key === 'enrollOutline') {
      if (v === '' || HEX_RE.test(v)) {
        out[key] = v === '' ? '' : v.toUpperCase()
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
