import { getBotSetting, setBotSetting } from '@/lib/bot-settings'

// Vertical banners are the portrait ads that sit beside the home page on wide
// screens (and in a swipeable strip below the hero on narrower ones). They live
// in the bot_settings KV so admins can create as many as they like without a
// schema change. The old single left/right `side_ads` value is migrated on read.

export const VERTICAL_BANNERS_KEY = 'vertical_banners'

export type VerticalBannerSide = 'left' | 'right' | 'auto'

export interface VerticalBanner {
  id: string
  side: VerticalBannerSide
  title: string
  text: string
  link: string
  link_label: string
  image_url: string
  active: boolean
  created_at: string
}

export const MAX_VERTICAL_BANNERS = 12

function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function cleanUrl(value: unknown, max = 500): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim().slice(0, max)
  if (!trimmed) return ''
  if (trimmed.startsWith('/')) return trimmed
  try {
    const url = new URL(trimmed)
    return url.protocol === 'https:' || url.protocol === 'http:' ? trimmed : ''
  } catch {
    return ''
  }
}

export function newVerticalBannerId(): string {
  const random = globalThis.crypto?.randomUUID?.()
  return random || `vb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function normalizeVerticalBanner(raw: unknown, fallbackId?: string): VerticalBanner | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Record<string, unknown>
  const side: VerticalBannerSide =
    source.side === 'left' || source.side === 'right' ? source.side : 'auto'
  const banner: VerticalBanner = {
    id: clean(source.id, 80) || fallbackId || newVerticalBannerId(),
    side,
    title: clean(source.title, 80),
    text: clean(source.text, 240),
    link: cleanUrl(source.link),
    link_label: clean(source.link_label, 40) || 'Learn more',
    image_url: cleanUrl(source.image_url),
    active: source.active === true,
    created_at:
      typeof source.created_at === 'string' && !Number.isNaN(Date.parse(source.created_at))
        ? source.created_at
        : new Date().toISOString(),
  }
  if (!banner.title && !banner.text && !banner.image_url) return null
  return banner
}

function parseList(raw: string): VerticalBanner[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(entry => normalizeVerticalBanner(entry))
      .filter((entry): entry is VerticalBanner => !!entry)
      .slice(0, MAX_VERTICAL_BANNERS)
  } catch {
    return []
  }
}

async function legacyBanners(): Promise<VerticalBanner[]> {
  const raw = await getBotSetting('side_ads')
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const banners: VerticalBanner[] = []
    for (const side of ['left', 'right'] as const) {
      const entry = parsed[side]
      if (!entry || typeof entry !== 'object') continue
      const banner = normalizeVerticalBanner({ ...(entry as Record<string, unknown>), side }, `legacy-${side}`)
      if (banner) banners.push(banner)
    }
    return banners
  } catch {
    return []
  }
}

export async function getVerticalBanners(): Promise<VerticalBanner[]> {
  const stored = parseList(await getBotSetting(VERTICAL_BANNERS_KEY))
  if (stored.length) return stored
  return legacyBanners()
}

export async function getActiveVerticalBanners(): Promise<VerticalBanner[]> {
  return (await getVerticalBanners()).filter(banner => banner.active)
}

export async function setVerticalBanners(banners: VerticalBanner[]): Promise<boolean> {
  const clean = banners
    .map(entry => normalizeVerticalBanner(entry))
    .filter((entry): entry is VerticalBanner => !!entry)
    .slice(0, MAX_VERTICAL_BANNERS)
  return setBotSetting(VERTICAL_BANNERS_KEY, JSON.stringify(clean))
}
