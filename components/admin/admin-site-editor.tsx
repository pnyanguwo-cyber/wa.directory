'use client'

import PortalSite from '@/components/portal/site'
import { WEBSITE_THEMES, type WebsiteThemeMeta } from '@/registry/websites'
import type { Business } from '@/types'

// Full-screen wrapper so an admin can work on any customer's website from the
// admin portal: the very same editor owners get, saved through
// /api/admin/site, with a live preview of the real page.
export default function AdminSiteEditor({
  business,
  onClose,
  onEditListing,
}: {
  business: Business
  onClose: () => void
  onEditListing: () => void
}) {
  const slug = business.slug || business.id
  const themeGallery: WebsiteThemeMeta[] = Object.values(WEBSITE_THEMES).map(entry => entry.meta)

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-surface" role="dialog" aria-modal="true" aria-label={`Website editor for ${business.name}`}>
      <header className="shrink-0 border-b border-gray-200 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Website editor</p>
            <h2 className="truncate text-base font-bold text-text-primary">{business.name}</h2>
          </div>
          <a
            href={`/site/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 shrink-0 rounded-full border border-gray-200 px-3 text-xs font-semibold text-text-primary hover:bg-surface inline-flex items-center"
          >
            Open live site ↗
          </a>
          <button
            type="button"
            onClick={onEditListing}
            className="h-9 shrink-0 rounded-full border border-gray-200 px-3 text-xs font-semibold text-text-primary hover:bg-surface"
          >
            Listing details
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 shrink-0 rounded-full bg-text-primary px-4 text-xs font-bold text-white hover:opacity-90"
          >
            Done
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[1680px] px-4 py-5 sm:px-6 lg:px-8">
          <PortalSite
            businessId={business.id}
            businessSlug={slug}
            businessName={business.name}
            generateSite={business.generate_site !== false}
            siteHero={business.site_hero || ''}
            siteServices={business.site_services || ''}
            siteContactEmail={business.site_contact_email || ''}
            siteTheme={business.site_theme || null}
            siteSocials={business.site_socials || null}
            siteContent={business.site_content || null}
            themeGallery={themeGallery}
            category={business.category?.[0] || ''}
            saveEndpoint="/api/admin/site"
            aiEnabled={false}
          />
        </div>
      </div>
    </div>
  )
}
