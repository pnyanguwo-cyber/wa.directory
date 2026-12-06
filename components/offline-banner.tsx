'use client'

import { useEffect, useState } from 'react'

/**
 * A calm, non-blocking "you're offline" strip. The PWA still has cached pages
 * and assets, so the app is not dead — this just tells the user why fresh
 * results and WhatsApp links may not load until the connection returns.
 */
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine)
    sync()
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])

  if (!offline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-center text-[12px] font-semibold text-white shadow-sm"
    >
      <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 8.5l7 7m0-7l-7 7M18.364 5.636a9 9 0 010 12.728M5.636 18.364a9 9 0 010-12.728" />
      </svg>
      You&rsquo;re offline — showing saved pages. Reconnect to search live.
    </div>
  )
}
