import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { getSupabase } from '@/lib/supabase-server'
import { slugify } from '@/lib/utils'
import { validateProductInput } from '@/lib/products'
import { syncProductEmbedding } from '@/lib/embeddings'
import { revalidatePath } from 'next/cache'

const ITEM_COLUMNS =
  'id, business_id, name, slug, price, description, category, subcategory, brand, item_condition, ' +
  'currency_code, price_type, availability_status, status, stock_quantity, image_url, image_luminance, ' +
  'is_active, ai_generated, published_at, created_at, updated_at'

function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (!/^https:\/\/[^\s]+$/.test(trimmed) || trimmed.length > 2048) return ''
  return trimmed
}

function sanitizeImageList(body: Record<string, unknown>): string[] {
  if (!Array.isArray(body.images)) return []
  const seen = new Set<string>()
  const urls: string[] = []
  for (const entry of body.images) {
    const url = sanitizeImageUrl(entry)
    if (url && !seen.has(url)) {
      seen.add(url)
      urls.push(url)
    }
    if (urls.length >= 6) break
  }
  return urls
}

// GET: list products for a business
export async function GET(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const { searchParams } = new URL(request.url)
  const businessId = searchParams.get('business_id')
  if (!businessId) return NextResponse.json({ error: 'business_id required' }, { status: 400 })

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('business_items')
    .select(ITEM_COLUMNS)
    .eq('business_id', businessId)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ items: data || [] })
}

// POST: create a product for a business
export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const businessId = typeof body?.business_id === 'string' ? body.business_id : ''
    if (!businessId) return NextResponse.json({ error: 'business_id required' }, { status: 400 })

    const supabase = getSupabase()

    // Get business slug for revalidation
    const { data: biz } = await supabase.from('businesses').select('slug').eq('id', businessId).maybeSingle()
    const slug = (biz as { slug?: string } | null)?.slug

    const images = sanitizeImageList(body)
    const image_url = sanitizeImageUrl(body?.image_url) || images[0] || ''

    const validation = validateProductInput({
      name: typeof body?.name === 'string' ? body.name : '',
      description: typeof body?.description === 'string' ? body.description : '',
      price: Number(body?.price),
      currency_code: typeof body?.currency_code === 'string' ? body.currency_code : 'USD',
      price_type: typeof body?.price_type === 'string' ? body.price_type : 'fixed',
      availability_status: typeof body?.availability_status === 'string' ? body.availability_status : '',
      stock_quantity: (body?.stock_quantity as number | null) ?? null,
      category: typeof body?.category === 'string' ? body.category : '',
      subcategory: typeof body?.subcategory === 'string' ? body.subcategory : '',
      brand: typeof body?.brand === 'string' ? body.brand : '',
      item_condition: typeof body?.item_condition === 'string' ? body.item_condition : '',
      status: typeof body?.status === 'string' ? body.status : 'active',
      image_url,
      ai_generated: body?.ai_generated === true,
    })
    if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 })
    const product = validation.value

    const imageLuminance = image_url ? null : null

    const { data, error } = await supabase
      .from('business_items')
      .insert({
        business_id: businessId,
        name: product.name,
        slug: slugify(product.name) || `item-${Date.now()}`,
        price: product.price,
        description: product.description,
        category: product.category,
        subcategory: product.subcategory,
        brand: product.brand,
        item_condition: product.item_condition,
        currency_code: product.currency_code,
        price_type: product.price_type,
        availability_status: product.availability_status,
        stock_quantity: product.stock_quantity,
        status: product.status,
        ai_generated: product.ai_generated,
        image_url: product.image_url,
        image_luminance: imageLuminance,
      })
      .select(ITEM_COLUMNS)
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const insertedId = (data as { id?: string } | null)?.id
    if (images.length > 0 && insertedId) {
      await supabase.from('business_item_images').insert(
        images.map((url, index) => ({ item_id: insertedId, url, position: index }))
      )
    }

    if (insertedId) {
      await syncProductEmbedding(insertedId).catch(() => false)
    }

    if (slug) {
      revalidatePath(`/business/${slug}`)
      revalidatePath(`/site/${slug}`)
    }

    return NextResponse.json({ item: data }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

// PUT: update a product
export async function PUT(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const itemId = typeof body?.id === 'string' ? body.id : ''
    if (!itemId) return NextResponse.json({ error: 'id required' }, { status: 400 })

    const supabase = getSupabase()

    // Get business slug for revalidation
    const { data: item } = await supabase.from('business_items').select('business_id').eq('id', itemId).maybeSingle()
    const businessId = (item as { business_id?: string } | null)?.business_id
    let slug: string | null = null
    if (businessId) {
      const { data: biz } = await supabase.from('businesses').select('slug').eq('id', businessId).maybeSingle()
      slug = (biz as { slug?: string } | null)?.slug || null
    }

    const updates: Record<string, unknown> = {}
    if (typeof body?.name === 'string') updates.name = body.name.trim()
    if (typeof body?.description === 'string') updates.description = body.description.trim()
    if (body?.price !== undefined) updates.price = Number(body.price) || 0
    if (typeof body?.currency_code === 'string') updates.currency_code = body.currency_code
    if (typeof body?.category === 'string') updates.category = body.category
    if (typeof body?.status === 'string') updates.status = body.status
    if (typeof body?.image_url === 'string') updates.image_url = body.image_url.trim()
    if (body?.stock_quantity !== undefined) updates.stock_quantity = body.stock_quantity

    const { data, error } = await supabase
      .from('business_items')
      .update(updates)
      .eq('id', itemId)
      .select(ITEM_COLUMNS)
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (slug) {
      revalidatePath(`/business/${slug}`)
      revalidatePath(`/site/${slug}`)
    }

    return NextResponse.json({ item: data })
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
}

// DELETE: delete a product
export async function DELETE(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const { searchParams } = new URL(request.url)
  const itemId = searchParams.get('id')
  if (!itemId) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const supabase = getSupabase()

  // Get business slug for revalidation
  const { data: item } = await supabase.from('business_items').select('business_id').eq('id', itemId).maybeSingle()
  const businessId = (item as { business_id?: string } | null)?.business_id
  let slug: string | null = null
  if (businessId) {
    const { data: biz } = await supabase.from('businesses').select('slug').eq('id', businessId).maybeSingle()
    slug = (biz as { slug?: string } | null)?.slug || null
  }

  const { error } = await supabase.from('business_items').delete().eq('id', itemId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (slug) {
    revalidatePath(`/business/${slug}`)
    revalidatePath(`/site/${slug}`)
  }

  return NextResponse.json({ ok: true })
}
