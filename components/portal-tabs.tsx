'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

const TABS = [
  { href: '/portal', label: 'Overview', icon: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125z' },
  { href: '/portal/branches', label: 'Branches', icon: 'M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21' },
  { href: '/portal/businesses', label: 'My Businesses', icon: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10' },
  { href: '/portal/ranking', label: 'Ranking', icon: 'M3 13.5 9 6.75l4.5 4.5L21 3.75M21 15.75v4.5a1.5 1.5 0 0 1-1.5 1.5h-15a1.5 1.5 0 0 1-1.5-1.5v-15a1.5 1.5 0 0 1 1.5-1.5h4.5' },
  { href: '/portal/conversations', label: 'Conversations', icon: 'M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337z' },
  { href: '/portal/improve', label: 'Improve', icon: 'M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09zM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456z' },
  { href: '/portal/billing', label: 'Billing', icon: 'M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5z' },
  { href: '/portal/shop', label: 'Shop', icon: 'M3 3h18l-7 8v6l-4 2v-8L3 3Z' },
  { href: '/portal/card', label: 'Card & QR', icon: 'M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15A2.25 2.25 0 0 0 2.25 6.75v10.5A2.25 2.25 0 0 0 4.5 19.5Zm6-10.438a2.25 2.25 0 1 0 0 4.376 2.25 2.25 0 0 0 0-4.375ZM5.25 17.5c.156-.682.556-1.305 1.238-1.712.726-.434 2.02-.538 3.512-.538s2.786.104 3.512.538c.682.407 1.082 1.03 1.238 1.712' },
  { href: '/portal/site', label: 'Website', icon: 'M12 2a10 10 0 1 0 10 10c0-5.5-4.5-10-10-10Z' },
]

export default function PortalTabs({ isHq = false }: { isHq?: boolean }) {
  const pathname = usePathname()
  const [pending, setPending] = useState<string | null>(null)

  useEffect(() => {
    setPending(null)
  }, [pathname])

  // Branches is an HQ-only tab: branch sessions never receive it.
  const tabs = isHq ? TABS : TABS.filter(t => t.href !== '/portal/branches')

  return (
    <div className="relative -mx-4 sm:mx-0">
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-4 sm:px-1 scrollbar-none">
        {tabs.map(t => {
          const matched = pending === t.href || (t.href === '/portal' ? pathname === '/portal' : pathname.startsWith(t.href))
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={() => setPending(t.href)}
              aria-current={matched ? 'page' : undefined}
              className={`h-11 px-3.5 sm:px-4 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-all shrink-0 ${
                matched
                  ? 'bg-whatsapp-500 text-white shadow-md'
                  : 'bg-white border border-gray-200/80 text-text-secondary hover:bg-surface'
              }`}
            >
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d={t.icon} />
              </svg>
              {t.label}
            </Link>
          )
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[rgb(var(--bg-primary))] to-transparent sm:hidden" />
    </div>
  )
}