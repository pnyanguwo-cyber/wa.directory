import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { adminGuard } from '@/lib/admin-auth'
import { actingAdminPhone } from '@/lib/admin-actor'
import { logActivity } from '@/lib/activity-log'
import { getSupabase } from '@/lib/supabase-server'
import { parseSiteContent } from '@/lib/site-content'
import { imageLuminanceFromUrl } from '@/lib/image-luminance'
import {
  contentEmpty,
  parseSiteSocials,
  parseSiteTheme,
  readSiteText,
  THEME_KEYS,
  SOCIAL_KEYS,
} from '@/lib/site-settings'
import type { SocialKey, ThemeKey } from '@/lib/site-settings'
import type { SiteContentBlocks } from '@/types'

// Admin-side twin of /api/portal/site: same columns, same validation, but the
// target business is named in the request instead of coming from a portal
// session, so support can fix a customer's website without their login.
export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = await request.json().catch(() => ({}))
    const businessId = typeof body?.businessId === 'string' ? body.businessId.trim() : ''
    if (!businessId) return NextResponse.json({ error: 'Missing business' }, { status: 400 })

    const supabase = getSupabase()
    const { data: business, error: lookupError } = await supabase
      .from('businesses')
      .select('id, slug, name')
      .eq('id', businessId)
      .maybeSingle()
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 })
    if (!business) return NextResponse.json({ error: 'Business not found' }, { status: 404 })

    const { site_hero, site_services, site_contact_email, generate_site } = readSiteText(body)
    const theme = parseSiteTheme(body?.site_theme)
    const socials = parseSiteSocials(body?.site_socials)

    const updates: {
      generate_site?: boolean
      site_hero?: string
      site_services?: string
      site_contact_email?: string
      site_theme?: Record<ThemeKey, string> | null
      site_socials?: Record<SocialKey, string> | null
      site_content?: SiteContentBlocks | null
      site_cover_luminance?: number | null
    } = {}
    if (generate_site !== null) updates.generate_site = generate_site
    if (site_hero !== null) updates.site_hero = site_hero
    if (site_services !== null) updates.site_services = site_services
    if (site_contact_email !== null) updates.site_contact_email = site_contact_email
    if (theme !== null) {
      const allDefault = THEME_KEYS.every(k => theme[k] === '')
      updates.site_theme = allDefault ? null : theme
    }
    if (socials !== null) {
      const allEmpty = SOCIAL_KEYS.every(k => socials[k] === '')
      updates.site_socials = allEmpty ? null : socials
    }

    // Structured content blocks (tagline / faq / hours / gallery).
    let finalContent: SiteContentBlocks | null = null
    if (body?.site_content !== undefined) {
      const parsed = parseSiteContent(body?.site_content)
      finalContent = {
        tagline: parsed.tagline,
        faq: parsed.faq,
        hours: parsed.hours,
        gallery: parsed.gallery,
        visuals: parsed.visuals,
        sections: parsed.sections,
        textStyle: parsed.textStyle,
      }
      updates.site_content = contentEmpty(finalContent) ? null : finalContent
      const galleryUrl =
        (!contentEmpty(finalContent)
          ? finalContent.visuals?.hero || finalContent.gallery?.[0]
          : '') || ''
      updates.site_cover_luminance = galleryUrl ? await imageLuminanceFromUrl(galleryUrl) : null
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const { error } = await supabase.from('businesses').update(updates).eq('id', business.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const slug = business.slug || business.id
    revalidatePath(`/site/${slug}`)
    revalidatePath(`/site-preview/${slug}`)
    revalidatePath(`/business/${slug}`)

    const admin = actingAdminPhone()
    await logActivity({
      kind: 'site_change',
      channel: 'admin',
      actor: admin ? `+${admin}` : 'Admin',
      businessId: business.id,
      businessName: business.name,
      summary: 'website saved by an admin',
      detail: { fields: Object.keys(updates) },
    })

    return NextResponse.json({ success: true, site_content: finalContent })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
