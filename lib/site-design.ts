import type { SiteDesignKey, SiteFontKey, SectionTextStyleKey, SectionTextStylePartial, SiteTextStyleMap, SiteTextStyleSection } from '@/types'

// Choosable auto-website templates. `classic` is the existing flagship look
// (every current site); maison/bolt/craft are the A/B/C references.
export interface DesignPreset {
  key: SiteDesignKey
  label: string
  desc: string
  defaultFont: SiteFontKey
  // Shared geometry tokens (Tailwind classes) injected by the template.
  radiusPill: string
  radiusCard: string
  radiusTile: string
  heroVariant: 'wash' | 'editorial' | 'bold' | 'warm'
  glass?: boolean
  centeredHero: boolean
  sectionRule: string
}

export const SITE_DESIGN_DEFAULT: SiteDesignKey = 'classic'

export const SITE_DESIGNS: DesignPreset[] = [
  {
    key: 'classic',
    label: 'Classic',
    desc: 'The flagship WA Directory look. Wash hero, frosted tiles.',
    defaultFont: 'modern',
    radiusPill: 'rounded-2xl',
    radiusCard: 'rounded-2xl',
    radiusTile: 'rounded-3xl',
    heroVariant: 'wash',
    centeredHero: false,
    sectionRule: '',
  },
  {
    key: 'maison',
    label: 'Maison',
    desc: 'Editorial luxury. Serif display, centered hero, thin rules.',
    defaultFont: 'editorial',
    radiusPill: 'rounded-full',
    radiusCard: 'rounded-lg',
    radiusTile: 'rounded-lg',
    heroVariant: 'editorial',
    centeredHero: true,
    sectionRule: 'border-t border-black/[0.08]',
  },
  {
    key: 'bolt',
    label: 'Bolt',
    desc: 'Bold conversion. Huge headline, stat chips and chunky cards.',
    defaultFont: 'grotesk',
    radiusPill: 'rounded-full',
    radiusCard: 'rounded-3xl',
    radiusTile: 'rounded-2xl',
    heroVariant: 'bold',
    centeredHero: false,
    sectionRule: '',
  },
  {
    key: 'glass',
    label: 'Liquid Glass',
    desc: 'Frosted floating panels. Liquid colour, soft light, deep blur.',
    defaultFont: 'grotesk',
    radiusPill: 'rounded-full',
    radiusCard: 'rounded-[1.75rem]',
    radiusTile: 'rounded-[1.5rem]',
    heroVariant: 'wash',
    centeredHero: false,
    sectionRule: '',
    glass: true,
  },
  {
    key: 'craft',
    label: 'Craft',
    desc: 'Warm market feel. Photo collage hero, tilted badges and soft pills.',
    defaultFont: 'warm',
    radiusPill: 'rounded-full',
    radiusCard: 'rounded-[1.75rem]',
    radiusTile: 'rounded-2xl',
    heroVariant: 'warm',
    centeredHero: false,
    sectionRule: '',
  },
]

export function getPreset(key?: string | null): DesignPreset {
  return SITE_DESIGNS.find(d => d.key === key) || SITE_DESIGNS[0]
}

// ---- Font pairs (loaded server-side via next/font in the template) --------
export const SITE_FONTS: { key: SiteFontKey; label: string; desc: string }[] = [
  { key: 'modern', label: 'Modern Sans', desc: 'Inter, the WA Directory system look' },
  { key: 'editorial', label: 'Editorial Serif', desc: 'Playfair Display + Inter' },
  { key: 'grotesk', label: 'Grotesk', desc: 'Space Grotesk + Inter' },
  { key: 'warm', label: 'Warm Serif', desc: 'DM Serif Display + DM Sans' },
  { key: 'sans', label: 'Sans', desc: 'Neutral system sans for body copy' },
  { key: 'serif', label: 'Serif', desc: 'Classic serif for headings' },
  { key: 'mono', label: 'Mono', desc: 'Technical monospace accents' },
]

// School / education presets. Same public-site family, different palette.
SITE_DESIGNS.push(
  {
    key: 'academy',
    label: 'Academy',
    desc: 'Calm slate hero, serif headlines and an enrolment banner for schools.',
    defaultFont: 'editorial',
    radiusPill: 'rounded-full',
    radiusCard: 'rounded-2xl',
    radiusTile: 'rounded-2xl',
    heroVariant: 'editorial',
    centeredHero: true,
    sectionRule: 'border-t border-black/[0.08]',
  },
  {
    key: 'campus',
    label: 'Campus',
    desc: 'Warm terracotta campus layout for colleges and training centres.',
    defaultFont: 'warm',
    radiusPill: 'rounded-full',
    radiusCard: 'rounded-2xl',
    radiusTile: 'rounded-2xl',
    heroVariant: 'warm',
    centeredHero: false,
    sectionRule: 'border-t border-black/[0.08]',
  },
)

// ---- Per-section text styling (owner/admin editable) ----------------------

export const SITE_FONT_KEYS: SiteFontKey[] = SITE_FONTS.map(f => f.key)

export const SITE_DESIGN_KEYS: SiteDesignKey[] = SITE_DESIGNS.map(d => d.key)

export function getFontMeta(key?: string | null) {
  return SITE_FONTS.find(f => f.key === key) || SITE_FONTS[0]
}

// Preferred theme order per category; includes every public-site theme so any can be picked.
// Lives here (not site-settings) so client editors can import it without pulling
// in server-only modules like sharp.
export function themeOrderFor(category?: string | null): SiteDesignKey[] {
  const lower = category ? category.toLowerCase() : ''
  const isSchool =
    lower.includes('school') ||
    lower.includes('academy') ||
    lower.includes('college') ||
    lower.includes('education') ||
    lower.includes('training') ||
    lower.includes('tuition')
  const isRetail =
    lower.includes('shop') ||
    lower.includes('store') ||
    lower.includes('market') ||
    lower.includes('retail') ||
    lower.includes('boutique')
  if (isSchool) return ['academy', 'campus', 'atlas', 'monolith', 'market', 'smooth']
  if (isRetail) return ['market', 'smooth', 'atlas', 'monolith', 'academy', 'campus']
  return ['atlas', 'monolith', 'market', 'smooth', 'academy', 'campus']
}

export type { SectionTextStylePartial, SiteTextStyleMap, SiteTextStyleSection } from '@/types'

export const SECTION_TEXT_STYLE_KEYS: readonly SectionTextStyleKey[] = [
  'outline',
  'color',
  'size',
  'font',
]

// Size tokens offered per section, with the rem size each resolves to.
export const SECTION_TEXT_SIZES: { key: string; label: string; rem: string }[] = [
  { key: 'xs', label: 'Extra small', rem: '0.8rem' },
  { key: 'sm', label: 'Small', rem: '0.95rem' },
  { key: 'md', label: 'Medium', rem: '1.1rem' },
  { key: 'lg', label: 'Large', rem: '1.35rem' },
  { key: 'xl', label: 'Extra large', rem: '1.7rem' },
  { key: '2xl', label: 'Huge', rem: '2.2rem' },
  { key: '3xl', label: 'Display', rem: '2.8rem' },
]

// The editable text groups on the public site, in the order the editor shows
// them. Each gets its own colour / outline / size / font overrides.
export const SECTION_TEXT_STYLE_TARGETS: { key: SiteTextStyleSection; label: string; hint: string }[] = [
  { key: 'hero', label: 'Hero name', hint: 'The big business name at the top of the hero' },
  { key: 'tagline', label: 'Tagline', hint: 'The line under the hero name' },
  { key: 'services', label: 'Services', hint: 'The services heading and cards' },
  { key: 'contact', label: 'Contact', hint: 'The closing contact band' },
  { key: 'faq', label: 'FAQ', hint: 'Questions and answers' },
  { key: 'hours', label: 'Opening hours', hint: 'The weekly hours list' },
]

// Generic font keys don't go through next/font; they map to system stacks.
export const SECTION_FONT_FAMILIES: Record<string, string> = {
  sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  serif: 'Georgia, "Times New Roman", Times, serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/
const TEXT_SIZE_KEYS = SECTION_TEXT_SIZES.map(s => s.key)

export function isSectionTextStylePartial(value: unknown): value is SectionTextStylePartial {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const obj = value as Record<string, unknown>
  for (const key of Object.keys(obj)) {
    if (key === 'hidden') {
      if (typeof obj.hidden !== 'boolean') return false
      continue
    }
    if (!SECTION_TEXT_STYLE_KEYS.includes(key as SectionTextStyleKey)) continue
    const val = obj[key]
    if (val === null || val === undefined) return false
    if (typeof val !== 'string') return false
  }
  return true
}

export function parseSectionTextStylePartial(value: unknown): SectionTextStylePartial | null {
  if (!isSectionTextStylePartial(value)) return null
  const obj = value as Record<string, unknown>
  const out: SectionTextStylePartial = {}
  if (obj.hidden === true) out.hidden = true
  for (const key of SECTION_TEXT_STYLE_KEYS) {
    const val = obj[key]
    if (typeof val !== 'string') continue
    const s = val.trim()
    if (!s) continue
    if (key === 'color' || key === 'outline') {
      if (HEX_COLOR_RE.test(s)) out[key] = s.toUpperCase()
    } else if (key === 'size') {
      if (TEXT_SIZE_KEYS.includes(s)) out[key] = s
    } else if (key === 'font') {
      if (SITE_FONT_KEYS.includes(s as SiteFontKey)) out[key] = s
    }
  }
  return Object.keys(out).length > 0 ? out : null
}

export function parseSiteTextStyleMap(value: unknown): SiteTextStyleMap | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const obj = value as Record<string, unknown>
  const out: SiteTextStyleMap = {}
  for (const { key } of SECTION_TEXT_STYLE_TARGETS) {
    const parsed = parseSectionTextStylePartial(obj[key])
    if (parsed) out[key] = parsed
  }
  return Object.keys(out).length > 0 ? out : null
}
