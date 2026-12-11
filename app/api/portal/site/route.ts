import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getActingPortalBusiness } from '@/lib/portal'
import { getSupabase } from '@/lib/supabase-server'
import { logActivity } from '@/lib/activity-log'
import { parseSiteContent, generateSiteSections, generateSiteDesign } from '@/lib/site-content'
import { imageLuminanceFromUrl } from '@/lib/image-luminance'
import { contentEmpty, parseSiteSocials, parseSiteTheme, readSiteText, THEME_KEYS, SOCIAL_KEYS } from '@/lib/site-settings'
import type { SocialKey, ThemeKey } from '@/lib/site-settings'
import type { SiteContentBlocks } from '@/types'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const session = await getActingPortalBusiness()
    if (!session) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
    const business = session.business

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
      // All-defaults theme clears the column so the site falls back to built-in styling.
      const allDefault = THEME_KEYS.every(k => theme[k] === '')
      updates.site_theme = allDefault ? null : theme
    }
    if (socials !== null) {
      // No links stored clears the column entirely.
      const allEmpty = SOCIAL_KEYS.every(k => socials[k] === '')
      updates.site_socials = allEmpty ? null : socials
    }

    // "Let AI decide": Gemini maps the business to a preset + font pair and
    // merges over whatever theme the owner already has.
    if (body?.design_ai === true) {
      const existing = (business.site_theme || {}) as Record<string, string>
      const chosen = await generateSiteDesign({
        businessName: business.name,
        category: business.category?.[0] || '',
        bio: business.site_hero || business.bio || '',
        city: business.city || '',
      })
      const merged: Record<string, string> = { ...existing, design: chosen.design }
      if (!merged.font) merged.font = chosen.font
      const allBlank = Object.keys(merged).length > 0 && Object.values(merged).every(v => v === '')
      updates.site_theme = allBlank ? null : merged
    }

    // Structured content blocks (tagline / faq / hours / gallery).
    let finalContent: SiteContentBlocks | null = null
    if (body?.site_content !== undefined || body?.generate_ai === true) {
      const parsed = parseSiteContent(body?.site_content)
      if (body?.generate_ai === true) {
        // Regenerate the tagline + FAQ with AI; keep manual hours/gallery.
        const ai = await generateSiteSections({
          businessName: business.name,
          category: business.category?.[0] || '',
          bio: (typeof body?.site_hero === 'string' ? body.site_hero.trim() : business.site_hero) || '',
          city: business.city || '',
        })
        finalContent = {
          tagline: ai.tagline,
          faq: ai.faq,
          hours: parsed.hours,
          gallery: parsed.gallery,
          visuals: parsed.visuals,
          sections: parsed.sections,
          textStyle: parsed.textStyle,
        }
      } else {
        finalContent = {
          tagline: parsed.tagline,
          faq: parsed.faq,
          hours: parsed.hours,
          gallery: parsed.gallery,
          visuals: parsed.visuals,
          sections: parsed.sections,
          textStyle: parsed.textStyle,
        }
      }
      updates.site_content = contentEmpty(finalContent) ? null : finalContent
      // Hero cover comes from the custom hero visual, else gallery[0]; keep its
      // luminance in lockstep (cleared → null → default wash on render).
      const galleryUrl =
        (!contentEmpty(finalContent)
          ? finalContent.visuals?.hero || finalContent.gallery?.[0]
          : '') || ''
      updates.site_cover_luminance = galleryUrl ? await imageLuminanceFromUrl(galleryUrl) : null
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const supabase = getSupabase()
    const { error } = await supabase.from('businesses').update(updates).eq('id', business.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Push the saved settings live immediately (auto-site + profile are ISR).
    const slug = business.slug || business.id
    revalidatePath(`/site/${slug}`)
    revalidatePath(`/business/${slug}`)

    await logActivity({
      kind: 'site_change',
      channel: 'portal',
      actor: business.name,
      businessId: business.id,
      businessName: business.name,
      summary: 'saved website changes',
      detail: { fields: Object.keys(updates) },
    })

    return NextResponse.json({ success: true, site_content: finalContent })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
