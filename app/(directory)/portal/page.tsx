import { redirect } from 'next/navigation'

// The website is the first thing owners open the portal to work on, so the
// portal root lands there instead of the read-only overview.
export const dynamic = 'force-dynamic'

export default function PortalPage({ searchParams }: { searchParams: { branch?: string } }) {
  const branch = searchParams?.branch
  redirect(branch ? `/portal/site?branch=${encodeURIComponent(branch)}` : '/portal/site')
}
