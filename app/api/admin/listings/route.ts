import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/admin-auth'
import { adminGuard } from '@/lib/admin-auth'

// One authenticated endpoint for the admin Listings tab — replaces the three
// browser-side anon queries (businesses, categories, active subscriptions).
export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  const supabase = getSupabase()
  const [businessesRes, categoriesRes, subsRes, verificationRes] = await Promise.all([
    supabase
      .from('businesses')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('categories').select('name, icon').eq('active', true),
    supabase.from('subscriptions').select('business_id').eq('status', 'active'),
    // Newest-first so the first hit per business is its latest decision.
    // Missing table (migration 044 not applied) must not break Listings.
    supabase
      .from('verification_log')
      .select('business_id, phone, actor, action, notify_ok, notify_channel, created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
  ])

  if (businessesRes.error) {
    return NextResponse.json({ error: businessesRes.error.message }, { status: 500 })
  }

  return NextResponse.json({
    businesses: businessesRes.data || [],
    categories: categoriesRes.data || [],
    premiumIds: (subsRes.data || []).map((s: { business_id: string }) => s.business_id),
    verifications: verificationRes.error ? [] : verificationRes.data || [],
  })
}
