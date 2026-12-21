'use client'

import { usePathname } from 'next/navigation'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Navbar from '@/components/navbar'
import Footer from '@/components/footer'
import BannerStrip from '@/components/banner-strip'

const SiteSplash = dynamic(() => import('@/components/site-splash'), { ssr: false })

// The public directory chrome (navbar, promo banner, wallpaper, footer, splash)
// belongs to visitors. On /admin it only eats screen height on a phone and
// paints light surfaces over the dark dashboard, so it is skipped there.
function isAdminRoute(pathname: string | null): boolean {
  return Boolean(pathname && pathname.startsWith('/admin'))
}

// The map owns the full screen on every device, so the global navbar and banner
// would only steal map space and add white bars above/below it.
function isMapRoute(pathname: string | null): boolean {
  return pathname === '/map'
}

export function SiteChromeHeader() {
  const pathname = usePathname()
  if (isAdminRoute(pathname) || isMapRoute(pathname)) return null
  return (
    <>
      <SiteSplash />
      <Navbar />
      <BannerStrip />
      <div aria-hidden="true" className="fixed inset-0 -z-30 pointer-events-none select-none">
        <Image
          src="/wadbody.webp"
          alt=""
          fill
          sizes="100vw"
          className="object-cover opacity-90 transition-opacity duration-500"
        />
      </div>
      <div
        aria-hidden="true"
        className="fixed inset-0 h-full w-full pointer-events-none select-none -z-20 bg-white/40 backdrop-blur-[0.5px]"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 h-full w-full pointer-events-none select-none -z-10 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(37,211,102,0.12),transparent)]"
      />
    </>
  )
}

export function SiteChromeFooter() {
  const pathname = usePathname()
  if (isAdminRoute(pathname)) return null
  return <Footer />
}
