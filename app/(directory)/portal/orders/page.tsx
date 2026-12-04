import { redirect } from 'next/navigation'
import { getActingPortalBusiness } from '@/lib/portal'
import PortalOrders from '@/components/portal/orders'

export const dynamic = 'force-dynamic'

export default async function PortalOrdersPage({ searchParams }: { searchParams: { branch?: string } }) {
  const session = await getActingPortalBusiness(searchParams?.branch)
  if (!session) redirect('/login')
  const business = session.business

  return <PortalOrders businessName={business.name} />
}
