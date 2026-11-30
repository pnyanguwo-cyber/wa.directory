import { getSupabase } from './supabase-server'

// Is this number already on the directory?
//
// The same business phone gets typed in a dozen ways (0771…, +263 771…,
// 263771…), so comparisons happen on a canonical key: international prefix and
// national trunk zero removed, digits only. Names and cities differ between
// copies ("Joe's Hardware" vs "Joes Hardware"), so the number is the only
// dependable identity a listing has.

export interface DuplicateListing {
  id: string
  name: string
  slug: string | null
  phone: string
  city: string | null
  verified: boolean
  added_by_name: string
  created_at: string
}

/** Canonical comparison key for a phone number, or '' when it is too short. */
export function phoneKey(raw: string | null | undefined): string {
  let digits = String(raw || '').replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('263') && digits.length > 9) digits = digits.slice(3)
  else if (digits.startsWith('0') && digits.length > 9) digits = digits.slice(1)
  return digits.length >= 9 ? digits : ''
}

/** Listings whose number matches, newest first. Excludes `excludeId` (edits). */
export async function findListingsByPhone(
  raw: string | null | undefined,
  excludeId?: string,
): Promise<DuplicateListing[]> {
  const key = phoneKey(raw)
  if (!key) return []

  const supabase = getSupabase()
  const base = 'id, name, slug, phone, city, verified, created_at'

  // Attribution may not exist in an environment that has not run migration
  // 048, so the first query asks for it and the retry drops it.
  let data: unknown[] | null = null
  let error: { message?: string } | null = null
  ;({ data, error } = await supabase
    .from('businesses')
    .select(`${base}, added_by_name`)
    .ilike('phone', `%${key}%`)
    .order('created_at', { ascending: false })
    .limit(25))
  if (error) {
    ;({ data, error } = await supabase
      .from('businesses')
      .select(base)
      .ilike('phone', `%${key}%`)
      .order('created_at', { ascending: false })
      .limit(25))
  }

  // A failed lookup must not block a registration: the guard is a safety net,
  // not the source of truth. The caller treats an empty list as "no match".
  if (error || !Array.isArray(data)) return []

  return (data as (Omit<DuplicateListing, 'added_by_name'> & { added_by_name?: string })[])
    .filter(row => phoneKey(row.phone) === key && row.id !== excludeId)
    .map(row => ({ ...row, added_by_name: row.added_by_name || '' }))
}

/** Standard explanation used by both the API and the dashboard. */
export function duplicateMessage(matches: DuplicateListing[]): string {
  const first = matches[0]
  if (!first) return ''
  const holder = first.added_by_name ? ` (added by ${first.added_by_name})` : ''
  return `This number is already on the directory as “${first.name}”${holder}. A number cannot be registered twice from the dashboard — only the owner can add another listing or a branch.`
}
