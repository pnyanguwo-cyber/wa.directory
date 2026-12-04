import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getSupabase } from '@/lib/supabase-server'
import { adminGuard } from '@/lib/admin-auth'
import { sniffImage, MAX_IMAGE_BYTES } from '@/lib/image-storage'
import { HERO_BUCKET, categoryHeroFolder } from '@/lib/category-heroes'

// Default website covers for a category, stored as a folder of images in the
// public 'categories' bucket. Generated sites with no hero of their own read
// this folder and pick one picture each.

const MAX_FILES = 12

// Sites are ISR-cached per slug; a new batch should not wait an hour to show.
function refreshSites() {
  try {
    revalidatePath('/site/[slug]', 'page')
  } catch {
    // Outside a request scope the cache catches up on its own.
  }
}

async function knownCategory(category: string): Promise<boolean> {
  if (!category || category.length > 80) return false
  const { data } = await getSupabase().from('categories').select('name').eq('name', category).maybeSingle()
  return !!data
}

export async function GET(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const category = new URL(request.url).searchParams.get('category')?.trim() || ''
  if (!category) return NextResponse.json({ error: 'category is required' }, { status: 400 })

  const folder = categoryHeroFolder(category)
  const supabase = getSupabase()
  const { data, error } = await supabase.storage.from(HERO_BUCKET).list(folder, {
    limit: 100,
    sortBy: { column: 'name', order: 'asc' },
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const images = (data || [])
    .filter(entry => entry.name && !entry.name.startsWith('.'))
    .map(entry => ({
      name: entry.name,
      url: supabase.storage.from(HERO_BUCKET).getPublicUrl(`${folder}/${entry.name}`).data.publicUrl,
    }))

  return NextResponse.json({ category, folder, images })
}

export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const form = await request.formData()
    const category = typeof form.get('category') === 'string' ? String(form.get('category')).trim() : ''
    if (!(await knownCategory(category))) {
      return NextResponse.json({ error: 'Unknown category' }, { status: 400 })
    }

    const files = form.getAll('files').filter((entry): entry is File => entry instanceof File && entry.size > 0)
    if (!files.length) return NextResponse.json({ error: 'No images provided' }, { status: 400 })
    if (files.length > MAX_FILES) {
      return NextResponse.json({ error: `Upload at most ${MAX_FILES} images at once` }, { status: 400 })
    }

    const folder = categoryHeroFolder(category)
    const supabase = getSupabase()
    const uploaded: string[] = []
    const rejected: string[] = []

    for (const file of files) {
      if (file.size > MAX_IMAGE_BYTES) {
        rejected.push(file.name)
        continue
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      const signature = sniffImage(bytes)
      if (!signature) {
        rejected.push(file.name)
        continue
      }
      const name = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${signature.ext}`
      const { error } = await supabase.storage
        .from(HERO_BUCKET)
        .upload(`${folder}/${name}`, bytes, { contentType: signature.type, upsert: false })
      if (error) {
        rejected.push(file.name)
        continue
      }
      uploaded.push(supabase.storage.from(HERO_BUCKET).getPublicUrl(`${folder}/${name}`).data.publicUrl)
    }

    if (uploaded.length) refreshSites()

    return NextResponse.json({
      added: uploaded.length,
      rejected,
      images: uploaded,
      ...(uploaded.length
        ? {}
        : { error: 'None of those files were usable images (PNG, JPEG, WebP or GIF under 6MB)' }),
    })
  } catch {
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const { category, name } = await request.json()
    if (typeof category !== 'string' || !category.trim()) {
      return NextResponse.json({ error: 'category is required' }, { status: 400 })
    }
    // A name is a single file in that category's folder, never a path.
    if (typeof name !== 'string' || !/^[A-Za-z0-9._-]{1,120}$/.test(name) || name.startsWith('.')) {
      return NextResponse.json({ error: 'Bad image name' }, { status: 400 })
    }

    const { error } = await getSupabase()
      .storage.from(HERO_BUCKET)
      .remove([`${categoryHeroFolder(category)}/${name}`])
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    refreshSites()
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}
