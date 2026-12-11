/* Category-aware wording for the website themes.
 *
 * Every theme is a template, so its section headings and placeholders cannot
 * be written for one trade: a plumber must never read "roastery", and a
 * restaurant must never read "hardware". Themes take their labels from here,
 * and this module decides whether the listing sells food, stock or a service.
 */

export type SiteKind = 'food' | 'shop' | 'service'

export interface SiteWording {
  kind: SiteKind
  /** Category as stored, e.g. "Food & Restaurant". */
  trade: string
  /** Same, upper-cased for tags and marquee text. */
  tradeUpper: string
  /** Small label under the brand name in the theme header. */
  headerTag: string
  verifiedTitle: string
  servicesTitle: string
  servicesLede: string
  catalogueEyebrow: string
  catalogueTitle: string
  catalogueLede: string
  searchPlaceholder: string
  emptyShopLede: string
  galleryTitle: string
  galleryLede: string
  reviewsTitle: string
  reviewsLede: string
  faqTitle: string
  faqLede: string
  contactTitle: string
  contactLede: string
  /** Plural noun for what the listing offers: dishes, products, services. */
  offering: string
  /** Optional call-to-action wording for schools/education listings. */
  enrollWords?: string
  enrollOpcLine?: string
}

const FOOD = [
  'food',
  'restaurant',
  'cafe',
  'café',
  'coffee',
  'bakery',
  'catering',
  'butcher',
  'grocery',
  'grocer',
  'supermarket',
  'deli',
  'pizza',
  'chicken',
  'grill',
  'kitchen',
  'juice',
  'ice cream',
  'confection',
  'bar &',
  'pub',
  'liquor',
  'takeaway',
  'fast food',
]

const SHOP = [
  'shop',
  'store',
  'hardware',
  'boutique',
  'electronic',
  'pharmacy',
  'furniture',
  'stationery',
  'fashion',
  'clothing',
  'shoe',
  'jewel',
  'spare',
  'gadget',
  'phone',
  'computer',
  'tyre',
  'agricultur',
  'seed',
  'feed',
  'building material',
  'wholesale',
  'retail',
  'market',
  'book',
  'toy',
  'cosmetic',
  'sports',
]

function titleCase(value: string): string {
  const clean = value.trim()
  if (!clean) return ''
  return clean
    .split(/\s+/)
    .map(word => (word.length > 3 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ')
    .replace(/^./, c => c.toUpperCase())
}

function kindFor(trade: string): SiteKind {
  const haystack = trade.toLowerCase()
  if (!haystack) return 'service'
  if (FOOD.some(word => haystack.includes(word))) return 'food'
  if (SHOP.some(word => haystack.includes(word))) return 'shop'
  return 'service'
}

export function siteWording(category?: string | null, city?: string | null): SiteWording {
  const trade = titleCase(category || '')
  const tradeUpper = trade.toUpperCase()
  const kind = kindFor(trade)
  const place = titleCase(city || '')

  const reviewsTitle = place ? `What ${place} Says` : 'What Customers Say'
  const reviewsLede = `Word of mouth from verified customers${place ? ` across ${place}` : ''}.`

  if (kind === 'food') {
    return {
      kind,
      trade,
      tradeUpper,
      headerTag: 'KITCHEN & COUNTER',
      verifiedTitle: 'Verified Kitchen',
      servicesTitle: 'Kitchen & Catering',
      servicesLede: 'Freshly made to order, from everyday favourites to larger catering requests.',
      catalogueEyebrow: "Today's Menu",
      catalogueTitle: 'From the Kitchen',
      catalogueLede: 'Pick what you would like, then send the order straight to us on WhatsApp.',
      searchPlaceholder: 'SEARCH THE MENU...',
      emptyShopLede: 'The menu is not listed here yet — message us and we will send today’s options.',
      galleryTitle: 'From the Kitchen',
      galleryLede: 'A look at recent plates, bakes and preparations.',
      reviewsTitle,
      reviewsLede,
      faqTitle: 'Orders, Bookings & Visits',
      faqLede: 'Everything you need to know before you order, book a table or visit.',
      contactTitle: 'Orders & Bookings',
      contactLede: 'Orders, bookings and questions — one message away.',
      offering: 'dishes',
    }
  }

  if (kind === 'shop') {
    return {
      kind,
      trade,
      tradeUpper,
      headerTag: tradeUpper ? `${tradeUpper} STORE` : 'STORE & COUNTER',
      verifiedTitle: 'Verified Shop',
      servicesTitle: tradeUpper ? `${trade} Services` : 'Services & Support',
      servicesLede: 'Help with sizing, stock, delivery and anything you cannot see on the shelf.',
      catalogueEyebrow: 'Current Stock',
      catalogueTitle: 'Catalogue & Store',
      catalogueLede: 'Browse what is listed right now, then message us for anything you do not see.',
      searchPlaceholder: 'SEARCH THE CATALOGUE...',
      emptyShopLede: 'Nothing is listed here yet — message us and we will send the current stock.',
      enrollWords: 'Enrol on WhatsApp to start booking →',
      enrollOpcLine: 'Enrol on WhatsApp to start booking →',
      galleryTitle: 'Inside the Shop',
      galleryLede: 'A look at our space and the stock we keep.',
      reviewsTitle,
      reviewsLede,
      faqTitle: 'Orders, Delivery & Visits',
      faqLede: 'Everything you need to know before you order or visit the shop.',
      contactTitle: 'Direct Concierge',
      contactLede: 'Stock questions, quotes or bulk orders — reach the counter directly.',
      offering: 'products',
    }
  }

  return {
    kind,
    trade,
    tradeUpper,
    headerTag: tradeUpper ? `${tradeUpper} SERVICES` : 'TRADES & SERVICES',
    verifiedTitle: 'Verified Business',
    servicesTitle: tradeUpper ? `${trade} Services` : 'Core Services',
    servicesLede: 'Dependable work, explained plainly and priced fairly — from the first call to the final finish.',
    catalogueEyebrow: 'Stock & Materials',
    catalogueTitle: 'Catalogue & Materials',
    catalogueLede: 'Parts, materials and equipment we work with — ask us for anything not listed.',
    searchPlaceholder: 'SEARCH THE CATALOGUE...',
      emptyShopLede: 'Nothing is listed here yet — message us with the job and we will quote it.',
      galleryTitle: 'Selected Work',
      galleryLede: trade ? `A closer look at recent ${trade.toLowerCase()} jobs and finished work.` : 'A closer look at recent jobs and finished work.',
      enrollWords: 'Enrol on WhatsApp to start booking →',
      enrollOpcLine: 'Enrol on WhatsApp to start booking →',

    reviewsTitle,
    reviewsLede,
    faqTitle: 'Questions, Quotes & Bookings',
    faqLede: 'Everything you need to know before you message us or book a visit.',
    contactTitle: 'Contact & Bookings',
    contactLede: 'Quotes, bookings and callouts — one message away.',
    offering: 'services',
  }

  // School / education trading branches: lessons, enrolments, open days.
  const tradeLower = (trade || '').toLowerCase()
  const schoolHints = [
    'education',
    'school',
    'academy',
    'learning',
    'tutoring',
    'tutor',
    'courses',
    'training',
    'workshop',
    'lessons',
    'enrolment',
    'enrollment',
    'childcare',
    'centre',
  ]
  if (schoolHints.some(t => tradeLower.includes(t))) {
    return {
      kind:
        tradeLower.includes('tutor') || tradeLower.includes('training') || tradeLower.includes('courses')
          ? 'service' as SiteKind
          : 'service' as SiteKind,
      trade,
      tradeUpper,
      headerTag: tradeUpper ? `${tradeUpper} SCHOOL` : 'SCHOOL & EDUCATION',
      verifiedTitle: 'Verified School',
      servicesTitle: tradeUpper ? `${trade} Services` : 'Core Services',
      servicesLede: 'Lessons, sessions and support — explained plainly and priced fairly.',
      catalogueEyebrow: 'Lessons & Sessions',
      catalogueTitle: 'Sessions & Courses',
      catalogueLede: 'What is listed right now, and how enrolments work — then message us to start.',
      searchPlaceholder: 'SEARCH SESSIONS…',
      emptyShopLede: 'Nothing is listed yet — message us with what you would like and we will quote it.',
      galleryTitle: 'Campus & Work',
      galleryLede: trade ? `A closer look at ${trade.toLowerCase()} spaces and work.` : 'A closer look at our spaces and work.',
      reviewsTitle,
      reviewsLede: `Word of mouth from enrolled learners${place ? ` across ${place}` : ''}.`,
      faqTitle: 'Enrolments, Sessions & Visits',
      faqLede: 'Everything you need to know before you enrol or visit the school.',
      contactTitle: 'Enrolments & Enquiries',
      contactLede: 'Enrolments, questions and visits — one message away.',
      offering: 'sessions',
    }
  }
}
