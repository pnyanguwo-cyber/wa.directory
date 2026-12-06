import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Terms of Use & Data Policy | WA Directory',
  description:
    'How WA Directory uses business photos and their metadata, location data, and the information buyers and sellers share before, during and after contact.',
  alternates: { canonical: '/terms' },
}

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: '1. Using WA Directory',
    body: [
      'WA Directory lists businesses and services in Zimbabwe and connects buyers to them on WhatsApp. By using the directory you agree to use it lawfully and to contact businesses only for genuine enquiries.',
      'Business information may come from the owner directly or from publicly available sources. Listings built from public information are reviewed by our team before the owner is notified.',
    ],
  },
  {
    title: '2. Photos, images and metadata',
    body: [
      'When you upload or send a photo, you confirm you have the right to share it. You give WA Directory a non-exclusive licence to display, resize and store that photo as part of your listing, website and directory search results.',
      'You also agree that WA Directory owns and may retain the metadata it derives from photos — including file properties, image hashes, colours, dimensions and any AI-detection or manipulation signals. We use this metadata to identify AI-generated or edited images, keep listings honest, and improve search quality.',
      'We may label or remove images that we believe are misleading, AI-generated without disclosure, or not owned by the uploader.',
    ],
  },
  {
    title: '3. Location data',
    body: [
      'We use location to verify that a business is where it says it is, to show nearby results, and to improve the directory and our matching. Location may be entered by an owner, sent with a message, or attached to a photo.',
      'We do not sell location data. It is used for verification, safety, search relevance and product improvement.',
    ],
  },
  {
    title: '4. Information we retain',
    body: [
      'We retain the information buyers and sellers provide before, during and after contact — including messages, searches, phone numbers, contact details, images, enquiries, orders, reviews and support conversations.',
      'This record lets our team resolve disputes, verify businesses, prevent fraud and improve the service. Authorised WA Directory administrators can access this information for those purposes.',
      'We keep it only as long as needed for these purposes, or as required by law, and then delete or anonymise it.',
    ],
  },
  {
    title: '5. Your choices',
    body: [
      'You can ask us to correct or remove your business information. Removing a listing does not automatically erase transaction and safety records we are entitled or required to keep.',
      'To make a request, message the WA Directory team on WhatsApp or email wadirectory@proton.me.',
    ],
  },
]

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-soft-lift backdrop-blur-xl sm:p-10">
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-whatsapp-600">Legal</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-text-primary sm:text-4xl">
          Terms of Use &amp; Data Policy
        </h1>
        <p className="mt-3 text-sm text-text-secondary">
          Last updated {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.
          This page explains what we collect, how photos and location are used, and what we keep.
        </p>

        <div className="mt-8 space-y-7">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-base font-bold text-text-primary">{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="mt-9 flex flex-wrap gap-3 border-t border-gray-100 pt-6">
          <Link
            href="/"
            className="btn-primary inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold"
          >
            Back to home
          </Link>
          <a
            href="mailto:wadirectory@proton.me"
            className="btn-secondary inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold"
          >
            Contact us
          </a>
        </div>
      </div>
    </div>
  )
}
