'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import Icon from '@/components/icon'

// A business website only goes live once its listing is active (paid or on
// trial). Everything else — approval pending, payment cancelled, listing
// expired or switched off — lands here instead of the generic 404, so a link
// that went out too early explains itself.
export default function WebsiteNotLive() {
  const params = useParams<{ slug: string }>()
  const slug = typeof params?.slug === 'string' ? params.slug : ''
  const profileHref = slug ? `/business/${slug}` : '/search'

  return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <div className="bg-gradient-to-br from-white/90 via-white/85 to-whatsapp-50/20 backdrop-blur-xl rounded-3xl border border-white/80 shadow-soft-lift p-8 sm:p-12">
        <div className="w-16 h-16 rounded-3xl bg-whatsapp-100 text-whatsapp-700 flex items-center justify-center mx-auto mb-5 shadow-sm">
          <Icon name="alertTriangle" className="w-8 h-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary mb-2 tracking-tight">
          This website is not live yet
        </h1>
        <p className="text-text-secondary text-sm sm:text-base mb-6 leading-relaxed">
          The business has been registered, but its website goes live once the listing is activated
          (a paid plan or the free trial). Visit the listing to contact the business in the meantime.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link
            href={profileHref}
            className="btn-primary h-11 px-6 text-sm font-semibold flex items-center gap-2 rounded-xl"
          >
            <span>View the listing</span>
          </Link>
          <Link
            href="/search"
            className="btn-secondary h-11 px-5 text-sm font-semibold flex items-center gap-2 rounded-xl"
          >
            <span>Browse Directory</span>
          </Link>
        </div>
        <p className="text-[11px] text-text-secondary mt-5">
          Business owner? Activate your listing from your portal or by replying <b>trial</b> or{' '}
          <b>pay</b> to the WA Directory bot.
        </p>
      </div>
    </div>
  )
}
