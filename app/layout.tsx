import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { SITE_URL } from '@/lib/site-url'
import ScrollToTop from '@/components/scroll-to-top'
import ActivityFeed from '@/components/admin/activity-feed'

// Self-hosted Inter variable font (weights 100-900, latin subset).
// No network dependency at build/dev time — Google Fonts being briefly
// unreachable used to silently drop real weights (incl. font-black 900),
// leaving only the Arial fallback and "un-bold" headings.
const inter = localFont({
  src: './fonts/inter-latin-wght-normal.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'WA Directory - Find any business on WhatsApp',
  description: 'AI finds shops, services, prices instantly',
  manifest: '/manifest.webmanifest',
  applicationName: 'WA Directory',
  appleWebApp: {
    capable: true,
    title: 'WA Directory',
    statusBarStyle: 'default',
  },
  icons: {
    // The public/favicon.png badge is the single source of truth for the tab,
    // bookmarks and search results. app/favicon.ico, app/icon.png and
    // app/apple-icon.png are generated from it so every crawler sees the same art.
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    siteName: 'WA Directory',
    locale: 'en_ZW',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'WA Directory: find any local business on WhatsApp' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og-image.png'],
  },
  // Machine-readable hint that Zimbabwe is the area served, used by both
  // Google and AI assistants when deciding which answers to surface us in.
  other: {
    'geo.region': 'ZW',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#25D366',
}

// Root layout is deliberately bare: fonts, metadata and globals only.
// The WA Directory chrome (navbar, footer, wallpaper) lives in the
// (directory) route group so auto-generated business websites (/site/*)
// render full-bleed with their own branded header/footer.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} min-h-screen font-sans`}>
        {/* Restore the admin's dark preference before first paint, on the
            dashboard only, so there is no white flash on every load. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=location.pathname;if(p.indexOf('/admin')===0){if(localStorage.getItem('admin-theme')==='dark')document.documentElement.classList.add('admin-dark')}else{var mq=window.matchMedia('(prefers-color-scheme: dark)');if(mq.matches)document.documentElement.classList.add('dark');mq.addEventListener('change',function(e){document.documentElement.classList.toggle('dark',e.matches)})}}catch(e){}",
          }}
        />
        <ScrollToTop />
        {children}
        {/* Renders only for a signed-in admin, on every page of the site
            (dashboard, previews, customer websites, directory). */}
        <ActivityFeed />
      </body>
    </html>
  )
}
