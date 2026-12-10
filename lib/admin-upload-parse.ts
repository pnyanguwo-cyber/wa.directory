// Parses a pasted list of businesses into one draft per business.
//
// Admins collect details in whatever shape the source has: a WhatsApp message,
// a spreadsheet copied as text, a notebook typed one line per shop. Rather
// than force a single rigid format, the parser accepts labelled lines
// ("Phone: …", "City — …"), bare phone numbers, bare URLs, and a one-line
// CSV shorthand, and splits entries on `---`, `===`, `***`, or a blank line.
//
// It never guesses a value it cannot see: anything unclear is left empty and a
// parse note tells the reviewer what still needs filling in.

export interface ParsedUpload {
  name: string
  phone: string
  owner_phone: string
  voice_phone: string
  whatsapp_username: string
  categories: string[]
  city: string
  area: string
  bio: string
  price_range: string
  address: string
  email: string
  website: string
  logo_url: string
  images: string[]
  source_text: string
  parse_note: string
}

type Field =
  | 'name'
  | 'phone'
  | 'owner_phone'
  | 'voice_phone'
  | 'whatsapp_username'
  | 'categories'
  | 'city'
  | 'area'
  | 'bio'
  | 'price_range'
  | 'address'
  | 'email'
  | 'website'
  | 'logo_url'
  | 'images'

function normalizeLabel(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

const ALIASES: Record<string, Field> = {}

function aliases(field: Field, labels: string[]) {
  for (const label of labels) ALIASES[normalizeLabel(label)] = field
}

aliases('name', ['name', 'business', 'business name', 'shop', 'shop name', 'company', 'company name', 'trader', 'brand'])
aliases('phone', ['phone', 'phone number', 'whatsapp', 'whatsapp number', 'number', 'contact', 'contact number', 'tel', 'telephone', 'mobile', 'cell', 'cellphone'])
aliases('owner_phone', ['owner', 'owner phone', 'owner number', 'owner whatsapp', 'owner mobile', 'owner cell', 'owner contact'])
aliases('voice_phone', ['calls', 'call line', 'landline', 'voice', 'voice phone', 'phone for calls', 'hotline'])
aliases('whatsapp_username', ['username', 'whatsapp username', 'handle'])
aliases('categories', ['category', 'categories', 'industry', 'type', 'service type', 'services', 'service', 'sector', 'field'])
aliases('city', ['city', 'town'])
aliases('area', ['area', 'suburb', 'neighbourhood', 'neighborhood', 'location', 'zone'])
aliases('bio', ['bio', 'about', 'about us', 'description', 'desc', 'summary', 'details', 'notes'])
aliases('price_range', ['price', 'price range', 'prices', 'cost', 'rates'])
aliases('address', ['address', 'physical address', 'street', 'street address'])
aliases('email', ['email', 'e-mail', 'email address', 'mail', 'contact email'])
aliases('website', ['website', 'web', 'site', 'url', 'webpage', 'link'])
aliases('logo_url', ['logo', 'logo url', 'logo image'])
aliases('images', ['image', 'images', 'photo', 'photos', 'picture', 'pictures', 'gallery', 'cover', 'cover image'])

const IMAGE_URL = /^https?:\/\/\S+\.(?:png|jpe?g|webp|gif)(?:\?\S*)?$/i
const ANY_URL = /^https?:\/\/\S+$/i
const DOMAIN = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i
const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const SEPARATOR = /^\s*(?:-{3,}|={3,}|\*{3,})\s*$/

function digits(value: string): string {
  return value.replace(/\D/g, '')
}

/** Zimbabwe-first international form for a single number: 0772 218 853 and
 * 263772218853 both become +263772218853. Landlines and other countries keep
 * their digits (no spaces) so the tel: link dials, and a hotline is never
 * mangled into a mobile. */
function toIntl(raw: string): string {
  const value = raw.trim()
  const d = digits(value)
  if (!d) return value
  if (d.startsWith('00')) return `+${d.slice(2)}`
  if (d.startsWith('263')) return `+${d}`
  if (d.startsWith('0')) {
    const national = d.slice(1)
    // 07… → a Zimbabwe mobile (9 digits after the trunk zero).
    if (national.startsWith('7') && national.length === 9) return `+263${national}`
    return d
  }
  if (d.startsWith('7') && d.length === 9) return `+263${d}`
  return value.startsWith('+') ? `+${d}` : d
}

/** A line that is a phone number and nothing else. */
function looksLikePhone(line: string): boolean {
  const d = digits(line)
  if (d.length < 9 || d.length > 15) return false
  // Ignore a line of prose that happens to contain a long number.
  const letters = line.replace(/[^A-Za-z]/g, '')
  return letters.length <= 4
}

function normalizeUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (ANY_URL.test(trimmed)) return trimmed
  if (DOMAIN.test(trimmed)) return `https://${trimmed}`
  return ''
}

function splitCategories(value: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of value.split(/[,/;|]/)) {
    const name = part.replace(/^[-•*\d.\s]+/, '').trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out.slice(0, 4)
}

function cleanName(value: string): string {
  return value.replace(/^[-•*\d.)\s]+/, '').replace(/\s+/g, ' ').trim().slice(0, 120)
}

function blank(source: string): ParsedUpload {
  return {
    name: '',
    phone: '',
    owner_phone: '',
    voice_phone: '',
    whatsapp_username: '',
    categories: [],
    city: '',
    area: '',
    bio: '',
    price_range: '',
    address: '',
    email: '',
    website: '',
    logo_url: '',
    images: [],
    source_text: source.slice(0, 6000),
    parse_note: '',
  }
}

function assign(out: ParsedUpload, field: Field, raw: string) {
  const value = raw.trim()
  if (!value) return
  if (field === 'categories') {
    out.categories = splitCategories(value)
    return
  }
  if (field === 'images') {
    for (const part of value.split(/[,;\s]+/)) {
      const url = normalizeUrl(part)
      if (url && !out.images.includes(url)) out.images.push(url)
    }
    return
  }
  if (field === 'website') {
    const url = normalizeUrl(value)
    if (url && !out.website) out.website = url
    return
  }
  if (field === 'logo_url') {
    const url = normalizeUrl(value)
    if (url) {
      out.logo_url = url
      if (!out.images.includes(url)) out.images.unshift(url)
    }
    return
  }
  if (field === 'email') {
    // Only a real address is kept; a stray "email us" note is not an email.
    const email = value.match(EMAIL_PATTERN)?.[0]
    if (email && !out.email) out.email = email.slice(0, 120)
    return
  }
  if (field === 'bio') {
    out.bio = out.bio ? `${out.bio}\n${value}` : value
    return
  }
  if (field === 'name') {
    if (!out.name) out.name = cleanName(value)
    return
  }
  if (!out[field]) out[field] = value
}

/** One-line shorthand: Name, Phone, Category, City, Area, Bio. */
function parseCsvLine(line: string): ParsedUpload | null {
  const parts = line.split(',').map(part => part.trim())
  if (parts.length < 3) return null
  const header = normalizeLabel(parts[0])
  if ((header === 'name' || header === 'business') && /phone|number|contact/.test(normalizeLabel(parts[1]))) {
    return null
  }
  if (!parts[0] || digits(parts[1] || '').length < 9) return null

  const out = blank(line)
  out.name = cleanName(parts[0])
  out.phone = parts[1]
  out.categories = splitCategories(parts[2] || '')
  out.city = parts[3] || ''
  out.area = parts[4] || ''
  out.bio = parts.slice(5).join(', ')
  return out
}

function parseBlock(block: string): ParsedUpload | null {
  const lines = block
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
  if (!lines.length) return null

  if (lines.length === 1) {
    const csv = parseCsvLine(lines[0])
    if (csv) return finish(csv)
  }

  const out = blank(block)
  const free: string[] = []

  for (const line of lines) {
    // Label: value (or Label - value / Label = value). A colon inside a bio
    // sentence is not a label because the label part stays short and known.
    const labelled = line.match(/^([A-Za-z][A-Za-z /&]{1,24}?)\s*(?::|=|\s[-–]\s)\s*(.+)$/)
    if (labelled) {
      const field = ALIASES[normalizeLabel(labelled[1])]
      if (field) {
        assign(out, field, labelled[2])
        continue
      }
    }

    // An empty labelled line ("Area:", "Website:", "Price:") is information
    // we simply do not have. Drop it instead of letting it fall through to the
    // free-text/bio tail.
    const emptyLabelled = line.match(/^([A-Za-z][A-Za-z /&]{1,24}?)\s*(?::|=)\s*$/)
    if (emptyLabelled && ALIASES[normalizeLabel(emptyLabelled[1])]) continue

    // "phone 0771 234 567" without a colon: the label must be a known one, so
    // a business name is never mistaken for a field.
    const spaced = line.match(/^([A-Za-z][A-Za-z /&]{1,20}?)\s+(.+)$/)
    if (spaced) {
      const field = ALIASES[normalizeLabel(spaced[1])]
      if (field) {
        assign(out, field, spaced[2])
        continue
      }
    }

    if (IMAGE_URL.test(line)) {
      if (!out.images.includes(line)) out.images.push(line)
      continue
    }
    if (ANY_URL.test(line) || (DOMAIN.test(line) && !looksLikePhone(line))) {
      if (!out.website) out.website = normalizeUrl(line)
      continue
    }
    if (looksLikePhone(line)) {
      if (!out.phone) out.phone = line
      continue
    }
    free.push(line)
  }

  // The first unlabelled line is the name; the rest reads as the bio.
  if (!out.name && free.length) out.name = cleanName(free.shift() || '')
  if (free.length) out.bio = out.bio ? `${out.bio}\n${free.join('\n')}` : free.join('\n')

  resolvePhonePlan(out)

  return finish(out)
}

/** The directory stores one WhatsApp number and one call number per listing. A
 * Phone line can list several numbers ("…; 0733 139 412; 0772 218 853"): the
 * first is the main number, the next fills the calls slot, and any further
 * ones are kept in the bio as "Also call: …" so none is lost. A number equal
 * to the Owner's WhatsApp is not repeated. */
function resolvePhonePlan(out: ParsedUpload) {
  const ownerKey = digits(out.owner_phone)
  const split = (value: string) =>
    value
      .split(/[;,|/]+/)
      .map(part => part.trim())
      .filter(part => digits(part).length >= 9)
  const phoneNums = split(out.phone)
  const voiceNums = split(out.voice_phone)
  if (phoneNums.length <= 1 && voiceNums.length === 0) return

  // With an Owner, that number is the listing's WhatsApp; the Phone line then
  // supplies call numbers. Without one, the first Phone number is the main one.
  const main = ownerKey ? out.owner_phone : phoneNums[0] || voiceNums[0] || out.phone
  const calls: string[] = []
  const push = (num: string) => {
    const key = digits(num)
    if (!key) return
    if (ownerKey && key === ownerKey) return
    if (!ownerKey && key === digits(main)) return
    if (calls.some(existing => digits(existing) === key)) return
    calls.push(num)
  }
  phoneNums.forEach(push)
  voiceNums.forEach(push)

  out.phone = main
  // A voice-only listing dials its main number and the directory never shows
  // voice_phone for phone_type='voice', so extra landlines/hotlines live in the
  // bio where they stay visible instead of disappearing into a hidden column.
  const mainIsMobile = isMobile(main)
  out.voice_phone = mainIsMobile ? calls[0] || '' : ''
  const extras = mainIsMobile ? calls.slice(1) : calls
  if (extras.length) {
    const line = `Also call: ${extras.join(', ')}`
    out.bio = out.bio ? `${out.bio} · ${line}` : line
  }
}

/** A Zimbabwe mobile, which is the only kind of number WhatsApp can reach. */
function isMobile(raw: string): boolean {
  let d = digits(raw)
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('263')) d = d.slice(3)
  else if (d.startsWith('0')) d = d.slice(1)
  return /^7\d{8}$/.test(d)
}

function finish(out: ParsedUpload): ParsedUpload | null {
  out.name = cleanName(out.name)
  // One canonical number per slot, so the WhatsApp link and the call button
  // both work regardless of how the number was typed.
  out.phone = toIntl(out.phone)
  out.owner_phone = toIntl(out.owner_phone)
  out.voice_phone = toIntl(out.voice_phone)
  out.bio = out.bio.replace(/\s*\n\s*/g, ' ').trim().slice(0, 700)
  // An email written anywhere in the block is captured, not left in the bio.
  // It is never guessed: only a complete address that was actually pasted.
  if (!out.email) {
    const found = out.bio.match(EMAIL_PATTERN)?.[0] || out.source_text.match(EMAIL_PATTERN)?.[0]
    if (found) {
      out.email = found.slice(0, 120)
      out.bio = out.bio.replace(found, ' ').replace(/\s+/g, ' ').trim()
    }
  }
  if (out.logo_url && !out.images.length) out.images.push(out.logo_url)

  if (!out.name) return null
  // A name on its own is not a business: without a number, a category or a
  // city it is almost always a pasted heading or a stray line. Keep the queue
  // for entries that can actually be reviewed.
  const identifiable =
    digits(out.phone).length >= 9 || out.categories.length > 0 || Boolean(out.city)
  if (!identifiable) return null

  const notes: string[] = []
  if (digits(out.phone).length < 9) notes.push('no usable phone number')
  if (!out.categories.length) notes.push('no category')
  if (!out.city) notes.push('no city')
  out.parse_note = notes.join(' · ')
  return out
}

/**
 * Split the pasted text into entries and parse each one.
 *
 * An explicit `---` separator always wins. Without one, blank lines split the
 * text, but a paragraph that clearly continues the previous entry (no phone,
 * no label, no name shape) is folded back into it so a wrapped bio does not
 * become a phantom business.
 */
export function parseMassUpload(text: string): ParsedUpload[] {
  const cleaned = String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim()
  if (!cleaned) return []

  const lines = cleaned.split('\n')
  const hasSeparator = lines.some(line => SEPARATOR.test(line))

  let blocks: string[]
  if (hasSeparator) {
    blocks = []
    let current: string[] = []
    for (const line of lines) {
      if (SEPARATOR.test(line)) {
        if (current.join('\n').trim()) blocks.push(current.join('\n'))
        current = []
      } else {
        current.push(line)
      }
    }
    if (current.join('\n').trim()) blocks.push(current.join('\n'))
  } else {
    const segments = cleaned.split(/\n\s*\n/).map(segment => segment.trim()).filter(Boolean)
    blocks = []
    for (const segment of segments) {
      const startsEntry =
        looksLikePhone(segment) ||
        /^[A-Za-z][A-Za-z /&]{1,24}?\s*(?::|=|\s[-–]\s)/.test(segment.split('\n')[0] || '') ||
        segment.split('\n').length > 1
      if (!startsEntry && blocks.length) {
        blocks[blocks.length - 1] += `\n\n${segment}`
      } else {
        blocks.push(segment)
      }
    }
  }

  const entries: ParsedUpload[] = []
  const seen = new Set<string>()
  for (const block of blocks) {
    const parsed = parseBlock(block)
    if (!parsed) continue
    // A repeated paste must not queue the same shop twice.
    const key = `${parsed.name.toLowerCase()}|${digits(parsed.phone)}`
    if (seen.has(key)) continue
    seen.add(key)
    entries.push(parsed)
    if (entries.length >= 100) break
  }
  return entries
}

function norm(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/**
 * Map a pasted category word onto the directory's own category name.
 * Exact name first, then keyword, then the closest containment match — so
 * "plumbing" becomes "Plumber" and "hair salon" becomes "Hair & Beauty".
 * Returns null when nothing is close enough; the reviewer then picks by hand.
 */
export function matchCategory(
  raw: string,
  known: { name: string; keywords?: string[] }[]
): string | null {
  const target = norm(raw)
  if (!target) return null
  // Whole words from the pasted value, used for keyword hits. Substring-only
  // matching turned "waterfalls" into a plumber, so a keyword must appear as
  // a real word unless the whole value is the keyword.
  const tokens = String(raw)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(token => token.length >= 4)

  let best: { name: string; score: number } | null = null

  for (const category of known) {
    const name = norm(category.name)
    if (!name) continue
    if (name === target) return category.name

    const ratio =
      target.length >= 4 && name.length >= 4
        ? Math.min(target.length, name.length) / Math.max(target.length, name.length)
        : 0
    if (ratio >= 0.6 && (name.includes(target) || target.includes(name))) {
      if (!best || ratio > best.score) best = { name: category.name, score: ratio }
    }

    for (const keyword of category.keywords || []) {
      const word = norm(keyword)
      if (word.length < 4) continue
      const score =
        target === word
          ? 1
          : tokens.includes(word)
            ? 0.9
            : word.includes(target) && target.length >= Math.ceil(word.length * 0.7)
              ? 0.8
              : 0
      if (score >= 0.8 && (!best || score > best.score)) best = { name: category.name, score }
    }
  }

  return best ? best.name : null
}
