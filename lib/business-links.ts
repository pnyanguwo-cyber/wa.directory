import type { SupabaseClient } from '@supabase/supabase-js'
import { SITE_URL } from './site-url'
import { internalShortUrl, normalizeShortUrl } from './short-links'

// The two links every owner is sent when a listing goes live. Kept in one
// place so the verification trail, the delivery alerts and the bot all relay
// the same URLs instead of three hand-built variants.
//
// `profile` prefers the short link the team pasted back onto the listing, then
// the free /u/<username> shortcut, then the full profile URL. `longProfile`
// is always the canonical /business/... URL.

export interface BusinessLinks {
  profile: string
  website: string
  longProfile: string
}

export function businessLinks(biz: {
  id?: string | null
  slug?: string | null
  username?: string | null
  short_url?: string | null
  shortUrl?: string | null
}): BusinessLinks {
  const key = (biz.slug || biz.username || biz.id || '').trim()
  if (!key) return { profile: '', website: '', longProfile: '' }

  const longProfile = `${SITE_URL}/business/${key}`
  const short =
    normalizeShortUrl(biz.short_url || biz.shortUrl) ||
    internalShortUrl(biz) ||
    longProfile

  return {
    profile: short,
    website: `${SITE_URL}/site/${key}`,
    longProfile,
  }
}

/**
 * Resolve the profile link for a business, looking up its stored short link
 * when the caller did not select that column. Never throws: a missing column
 * (migration 050 not applied) just falls back to /u/<username> or the long URL.
 */
export async function businessProfileLink(
  supabase: SupabaseClient,
  biz: {
    id: string
    slug?: string | null
    username?: string | null
    short_url?: string | null
  }
): Promise<string> {
  let shortUrl = String(biz.short_url || '')
  if (!shortUrl) {
    try {
      const { data } = await supabase
        .from('businesses')
        .select('short_url')
        .eq('id', biz.id)
        .maybeSingle()
      shortUrl = String((data as { short_url?: string | null } | null)?.short_url || '')
    } catch {
      // Keep falling back.
    }
  }
  return businessLinks({ ...biz, short_url: shortUrl }).profile
}
