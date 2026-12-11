import { getCached, setCached } from './ai-cache'
import { callGemini } from './gemini'

export interface SiteContent {
  hero: string
  services: string
}

// Site copy is rendered on every ISR rebuild and on every new listing page, so
// this must not call Gemini by default. A cold build of ~700 sites would ask
// for ~700 paragraphs and exhaust a free daily quota on its own. Render paths
// use whatever copy is already cached (or deterministic template copy); only an
// explicit write, such as creating a listing, opts into generation.
export async function generateSiteContent(
  input: {
    businessName: string
    category: string
    bio: string
    city: string
    /** Product names give the strongest clue about what is actually sold. */
    products?: string[]
  },
  opts: { allowAi?: boolean } = {}
): Promise<SiteContent> {
  const productKey = (input.products || []).join('|').toLowerCase().slice(0, 200)
  const cacheKey = `site_content:v2:${input.businessName.toLowerCase().trim()}:${input.city.toLowerCase().trim()}:${productKey}`
  const cached = await getCached<SiteContent>(cacheKey)
  if (cached) return cached

  // Deterministic copy still tries to sound like this business, not a
  // template: the bio wins, then real product names, then the category.
  const products = (input.products || []).filter(Boolean).slice(0, 5)
  const productLine = products.length
    ? products.join(', ')
    : ''
  const fallback: SiteContent = {
    hero: input.bio && input.bio.trim()
      ? input.bio.trim().slice(0, 220)
      : `Welcome to ${input.businessName}${input.city ? ` in ${input.city}` : ''}. ${productLine
          ? `We stock ${productLine} and more — message us on WhatsApp for availability and prices.`
          : `We help customers with ${input.category || 'what they need'}, with friendly service and fast replies on WhatsApp.`}`,
    services: productLine
      ? `Popular right now: ${productLine}. Tell us what you need and we will confirm price, availability and delivery on WhatsApp.`
      : input.bio && input.bio.trim()
        ? input.bio.trim().slice(0, 260)
        : `We specialise in ${input.category || 'professional'} services, providing dependable, affordable and friendly support for every client. Reach out on WhatsApp for a quote.`,
  }

  if (!opts.allowAi || !process.env.GEMINI_API_KEY) return fallback

  const productHint = products.length
    ? ` Products they currently sell: ${products.join(', ')}.`
    : ''
  const text = await callGemini(
    `Write website copy for a local business called "${input.businessName}"${input.city ? ` in ${input.city}` : ''}. Category: ${input.category || 'services'}. Bio: ${input.bio || ''}.${productHint} First infer what this specific business actually does from its name, bio, category and products — use the concrete service, not a generic "quality services" phrase. If the clues are too thin to be specific, write warm but general copy; never invent facts, prices, years or certifications. Return ONLY a JSON object with two string keys: "hero" (a short, specific headline + intro, max 2 sentences) and "services" (a short services overview naming what they actually offer, max 3 sentences). No markdown, no keys other than hero/services, no explanation.`,
    { feature: 'seo_blurb', channel: 'web' },
    { preferLite: true }
  ) || ''

  const match = text.match(/\{[\s\S]*?\}/)
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as Partial<SiteContent>
      if (parsed.hero && typeof parsed.hero === 'string' && parsed.hero.trim()) {
        const content: SiteContent = { hero: parsed.hero.trim().slice(0, 500), services: parsed.services?.trim() || fallback.services }
        await setCached(cacheKey, content)
        return content
      }
    } catch {
      // Malformed JSON from the model → fall through to the default copy.
    }
  }

  return fallback
}
