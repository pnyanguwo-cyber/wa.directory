'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import Icon from '@/components/icon'

export default function Footer() {
  const pathname = usePathname()
  if (pathname === '/map') return null

  return (
    <footer className="mt-12 border-t border-gray-200/80 bg-surface/70 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-6 sm:gap-8 text-left">
          {/* Brand Col */}
          <div className="col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <Image
                src="/logo-square.png"
                alt="WA Directory logo"
                width={36}
                height={36}
                className="h-9 w-9 rounded-xl object-contain shadow-sm"
              />
              <span className="font-extrabold text-base tracking-tight text-text-primary">
                WA Directory
              </span>
            </div>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              Zimbabwe&apos;s AI-powered business directory. Discover verified local shops, compare real-time prices, and chat directly on WhatsApp.
            </p>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-whatsapp-100/70 text-whatsapp-800 text-xs font-semibold">
              <Icon name="mapPin" className="w-3.5 h-3.5" />
              <span>Made for Zimbabwe</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-bold mb-3 text-sm text-text-primary tracking-tight">
              Explore Directory
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-text-secondary">
              <li>
                <Link href="/yellow-pages" className="text-amber-700 hover:underline font-semibold">
                  ★ Yellow Pages: Emergency &amp; Government
                </Link>
              </li>
            </ul>
          </div>

          {/* For Businesses */}
          <div>
            <h3 className="font-bold mb-3 text-sm text-text-primary tracking-tight">
              For Businesses
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-text-secondary">
              <li>
                <Link href="/list" className="text-whatsapp-600 hover:underline font-semibold flex items-center gap-1">
                  <span>List Your Business Free</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-whatsapp-600 transition-colors">
                  Owner Portal Login
                </Link>
              </li>
              <li>
                <Link href="/portal/billing" className="hover:text-whatsapp-600 transition-colors">
                  Premium Ranking & Bids
                </Link>
              </li>
              <li>
                <Link href="/pay" className="hover:text-whatsapp-600 transition-colors">
                  Pay for a Listing
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-bold mb-3 text-sm text-text-primary tracking-tight">
              Contact
            </h3>
            <a
              href="mailto:wadirectory@proton.me"
              className="text-xs sm:text-sm text-text-secondary hover:text-whatsapp-600 transition-colors break-all"
            >
              wadirectory@proton.me
            </a>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-200/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-secondary">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>&copy; {new Date().getFullYear()} WA Directory. All rights reserved.</span>
            <Link href="/terms" className="hover:text-whatsapp-600 transition-colors underline underline-offset-2">
              Terms &amp; data use
            </Link>
          </p>
          <p className="flex items-center gap-1">
            <span>Powered by WhatsApp Cloud & Google Gemini AI</span>
          </p>
        </div>
      </div>
    </footer>
  )
}

