import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/admin-auth'
import { adminGuard } from '@/lib/admin-auth'
import { revalidateTag } from 'next/cache'
import { categories as staticCategories } from '@/data/categories'
import { FALLBACK_CATEGORY_EMOJI, suggestCategoryEmoji } from '@/lib/category-emoji'

// Refresh the cached category list so a new or re-emoji'd category shows on the
// directory straight away instead of waiting for the cache window.
const CATEGORIES_TAG = 'approved-categories'

/** Lowercase, word-split form used to compare category names and keywords. */
function normalizeCategoryText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function stemCategoryWord(word: string): string {
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word
}

/**
 * The emoji a new category should get when the admin does not pick one: match
 * the name against the known categories, then their keywords, then a shared
 * word. "Gyms" lands on the Fitness & Gym icon, "Solar Installation" finds
 * the category that already lists solar in its keywords. Unknown names keep
 * the neutral clipboard rather than a wrong picture.
 */
function resolveCategoryEmoji(name: string): string {
  const query = normalizeCategoryText(name)
  if (!query) return FALLBACK_CATEGORY_EMOJI
  const exact = staticCategories.find(c => normalizeCategoryText(c.name) === query)
  if (exact?.icon) return exact.icon

  const families = staticCategories.map(c => ({
    icon: c.icon,
    phrases: [c.name, ...(c.keywords || [])].map(normalizeCategoryText).filter(Boolean),
  }))

  const phraseHit = families.find(f => f.phrases.includes(query))
  if (phraseHit) return phraseHit.icon

  // The trade's own words (solar, pest, welding…) beat a vague shared word that
  // only happens to appear in another category's keywords.
  const tradeHit = suggestCategoryEmoji(name)
  if (tradeHit) return tradeHit

  const words = query.split(' ').filter(Boolean).map(stemCategoryWord)
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    if (word.length < 4) continue
    const hit = families.find(f =>
      f.phrases.some(phrase => phrase.split(' ').map(stemCategoryWord).includes(word))
    )
    if (hit) return hit.icon
  }
  return FALLBACK_CATEGORY_EMOJI
}

async function computeUsage(supabase: ReturnType<typeof getSupabase>): Promise<Map<string, number>> {
  const usage = new Map<string, number>()
  const { data } = await supabase.from('businesses').select('category')
  for (const b of data || []) {
    for (const c of (b as { category?: string[] }).category || []) {
      usage.set(c, (usage.get(c) || 0) + 1)
    }
  }
  return usage
}

export async function GET() {
  const denied = adminGuard()
  if (denied) return denied

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const usage = await computeUsage(supabase)
  const rows = (data || []).map(r => ({ ...r, business_count: usage.get(r.name) || 0 }))

  return NextResponse.json({ categories: rows })
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const { names, icon } = await request.json()
    const list = (Array.isArray(names) ? names : [names])
      .map((n: unknown) => typeof n === 'string' ? n.trim() : '')
      .filter(n => n.length > 0 && n.length <= 60)

    if (list.length === 0) return NextResponse.json({ error: 'No valid names provided' }, { status: 400 })

    const supabase = getSupabase()
    const { data: existing } = await supabase.from('categories').select('name')

    const existingLower = new Set((existing || []).map(r => (r as { name: string }).name.toLowerCase()))
    const fresh = list.filter(n => !existingLower.has(n.toLowerCase()))

    if (fresh.length === 0) return NextResponse.json({ success: true, added: 0, skipped: list.length })

    const rows = fresh.map(n => ({
      name: n,
      // One chosen emoji applies to the whole paste only when it was supplied;
      // otherwise each new name gets the closest known category icon.
      icon: (typeof icon === 'string' && icon.trim()) || resolveCategoryEmoji(n),
      keywords: [],
      active: true,
    }))
    const { error } = await supabase.from('categories').insert(rows)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    revalidateTag(CATEGORIES_TAG)

    return NextResponse.json({
      success: true,
      added: fresh.length,
      skipped: list.length - fresh.length,
      // The review window opens on exactly what was created, in paste order.
      added_names: fresh,
    })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const { id, name, icon, keywords, active, special } = await request.json()
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const supabase = getSupabase()
    const { data: existing } = await supabase
      .from('categories')
      .select('name')
      .eq('id', id)
      .single()

    const patch: Record<string, unknown> = {}
    if (name !== undefined) patch.name = name.trim()
    if (icon !== undefined) patch.icon = icon
    if (keywords !== undefined) patch.keywords = keywords
    if (active !== undefined) patch.active = active
    if (special !== undefined) patch.special = !!special

    const { error } = await supabase.from('categories').update(patch).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    revalidateTag(CATEGORIES_TAG)

    // Rename references in businesses
    if (name !== undefined && existing && existing.name !== name.trim()) {
      const { data: businesses } = await supabase.from('businesses').select('id, category')
      for (const b of businesses || []) {
        const arr = (b as { category?: string[] }).category || []
        if (arr.includes(existing.name)) {
          await supabase
            .from('businesses')
            .update({ category: arr.map((c: string) => (c === existing.name ? name.trim() : c)) })
            .eq('id', b.id)
        }
      }
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

export async function DELETE(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const { id } = await request.json()
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const supabase = getSupabase()
    const { data: existing } = await supabase
      .from('categories')
      .select('name')
      .eq('id', id)
      .single()

    if (!existing) return NextResponse.json({ error: 'Category not found' }, { status: 404 })

    const { data: businesses } = await supabase.from('businesses').select('id, category')
    for (const b of businesses || []) {
      const arr = (b as { category?: string[] }).category || []
      if (arr.includes(existing.name)) {
        await supabase
          .from('businesses')
          .update({ category: arr.filter((c: string) => c !== existing.name) })
          .eq('id', b.id)
      }
    }

    const { error } = await supabase.from('categories').delete().eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    revalidateTag(CATEGORIES_TAG)

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
