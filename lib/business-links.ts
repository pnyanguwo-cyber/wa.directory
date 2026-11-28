import { SITE_URL } from './site-url'

// The two links every owner is sent when a listing goes live. Kept in one
// place so the verification trail, the delivery alerts and the bot all relay
// the same URLs instead of three hand-built variants.

export interface BusinessLinks {
  profile: string
  website: string
}

export function businessLinks(biz: {
  id?: string | null
  slug?: string | null
  username?: string | null
}): BusinessLinks {
  const key = (biz.slug || biz.username || biz.id || '').trim()
  if (!key) return { profile: '', website: '' }
  return {
    profile: `${SITE_URL}/business/${key}`,
    website: `${SITE_URL}/site/${key}`,
  }
}
