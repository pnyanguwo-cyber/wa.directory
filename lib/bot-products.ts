import { getSupabase } from '@/lib/supabase-server'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { validateProductInput } from '@/lib/products'
import { slugify } from '@/lib/utils'

/**
 * Let a verified business owner stock the shop from WhatsApp without a photo.
 *
 * Supported forms:
 *   add bread $2
 *   add brown bread 2.50
 *   product bread
 *   add bread $2 each   (price token is still picked up)
 *
 * When no price is given the item is saved as "price on request".
 */
export async function handleAddProductCommand(phone: string, text: string): Promise<void> {
  const supabase = getSupabase()

  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, slug, verified, payment_status')
    .eq('phone', phone)
    .maybeSingle()

  if (!business) {
    await sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with *register*.')
    return
  }

  if (!business.verified) {
    await sendWhatsAppMessage(phone, `*${business.name}* is not verified yet, so products cannot be added. An admin must approve your listing first.`)
    return
  }

  // Strip the leading keyword.
  const lower = text.toLowerCase().trim()
  let body = text.trim()
  for (const kw of ['add product', 'add item', 'new product', 'new item', 'product', 'item', 'add']) {
    if (lower === kw || lower.startsWith(kw + ' ')) {
      body = text.slice(kw.length).trim()
      break
    }
  }

  if (!body) {
    await sendWhatsAppMessage(
      phone,
      '*Add a product (no photo needed)*\n\n' +
        'Format: `add <name> <price>`\n' +
        'Examples:\n' +
        '• `add bread $2`\n' +
        '• `add brown bread 2.50`\n' +
        '• `add cake` (saved as price on request)\n\n' +
        'To add with a photo instead, send the photo then reply/caption it with `name price`.'
    )
    return
  }

  const tokens = body.split(/\s+/)
  let priceIndex = -1
  let price = NaN
  for (let i = tokens.length - 1; i >= 0; i--) {
    const m = tokens[i].match(/^\$?(\d+(?:\.\d+)?)$/)
    if (m) {
      price = parseFloat(m[1])
      priceIndex = i
      break
    }
  }

  const priceType = Number.isFinite(price) ? 'fixed' : 'on_request'
  const name = (priceIndex >= 0 ? tokens.filter((_, i) => i !== priceIndex) : tokens).join(' ').trim()

  if (name.length < 2) {
    await sendWhatsAppMessage(phone, 'Please include a product name. Example: `add bread $2`.')
    return
  }

  const validation = validateProductInput({
    name,
    price: Number.isFinite(price) ? price : 0,
    price_type: priceType,
    status: 'active',
    image_url: '',
  })

  if (!validation.ok) {
    await sendWhatsAppMessage(phone, `Could not add product: ${validation.error}`)
    return
  }

  const product = validation.value

  const { data, error } = await supabase
    .from('business_items')
    .insert({
      business_id: business.id,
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
      image_luminance: null,
    })
    .select('id, name, price, price_type, currency_code')
    .single()

  if (error || !data) {
    console.error('[bot-products] insert failed:', error?.message)
    await sendWhatsAppMessage(phone, 'Sorry, I could not add that product right now. Please try again or add it from your portal.')
    return
  }

  const priceLine =
    data.price_type === 'on_request'
      ? 'Price: on request'
      : `Price: ${data.currency_code || 'USD'} ${Number(data.price).toFixed(2)}`

  await sendWhatsAppMessage(
    phone,
    `✅ *${data.name}* added to your shop (no photo).\n${priceLine}\n\nIt now appears on your website and in search. Add a photo later from the portal if you want.`
  )
}