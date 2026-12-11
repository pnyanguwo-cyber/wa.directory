'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { ImageUploader } from '@/components/image-uploader'
import { SOCIAL_KEYS, SOCIAL_META, SocialIcon, type SocialKey } from '@/components/social-icons'
import { SITE_DESIGNS, SITE_FONTS, SECTION_TEXT_SIZES, SECTION_TEXT_STYLE_TARGETS } from '@/lib/site-design'
import { themeOrderFor } from '@/lib/site-design'
import type { SiteDesignKey } from '@/types'
import { Check, Droplets, Gem, LayoutTemplate, Layers, Palette, PanelTop, Sparkles, Zap, type LucideIcon } from 'lucide-react'

const DESIGN_ICONS: Record<string, LucideIcon> = {
  classic: LayoutTemplate,
  maison: Gem,
  bolt: Zap,
  craft: Palette,
  glass: Droplets,
}
import type { SiteHoursEntry, SiteFaqEntry, SiteContentBlocks, SiteSectionVisibility, SiteVisuals, SiteTextStyleMap, SiteTextStyleSection, SectionTextStyleKey } from '@/types'
import type { WebsiteThemeMeta } from '@/registry/websites'

type ThemeKey = 'header' | 'hero' | 'shop' | 'contact' | 'accent'
type SiteTheme = Record<ThemeKey, string> & {
  design?: string
  font?: string
  orientation?: string
  overlay?: string
  headerStyle?: string
  heroShade?: string
  heroName?: string
  scrollWords?: string
  scrollShow?: string
  enrollWords?: string
  enrollShow?: string
  enrollColor?: string
  enrollOutline?: string
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Every switchable band on the auto-website. The admin portal reuses this
// editor, so owners and support see the same list.
const SECTION_TOGGLES: { key: keyof SiteSectionVisibility; label: string; hint: string }[] = [
  { key: 'hero', label: 'Hero', hint: 'Headline, tagline and call-to-action' },
  { key: 'stats', label: 'Stats strip', hint: 'Rating, reviews and product count' },
  { key: 'services', label: 'Services', hint: 'The services grid' },
  { key: 'shop', label: 'Shop', hint: 'Product listings' },
  { key: 'gallery', label: 'Gallery', hint: 'Photo gallery' },
  { key: 'reviews', label: 'Reviews', hint: 'Customer testimonials' },
  { key: 'faq', label: 'FAQ', hint: 'Frequently asked questions' },
  { key: 'hours', label: 'Opening hours', hint: 'Weekly hours' },
  { key: 'contact', label: 'Contact band', hint: 'Closing call-to-action' },
  { key: 'footer', label: 'Footer', hint: 'Bottom business strip' },
]

const THEME_ROWS: { key: ThemeKey; label: string; hint: string }[] = [
  { key: 'header', label: 'Header', hint: 'Top bar with your business name' },
  { key: 'hero', label: 'Hero', hint: 'The big intro section' },
  { key: 'shop', label: 'Shop', hint: 'Panel behind your item listings' },
  { key: 'contact', label: 'Contact band', hint: 'The closing call-to-action' },
  { key: 'accent', label: 'Accent', hint: 'Buttons, stars and price badges (default: per-category colour)' },
]

// One-tap colour schemes that fill every section at once.
const PALETTES: { name: string; theme: SiteTheme }[] = [
  { name: 'WhatsApp', theme: { header: '', hero: '', shop: '', contact: '', accent: '#25D366' } },
  { name: 'Deep forest', theme: { header: '#075E54', hero: '#07381B', shop: '', contact: '#25D366', accent: '#25D366' } },
  { name: 'Royal blue', theme: { header: '#1E3A8A', hero: '#1D4ED8', shop: '', contact: '#3B82F6', accent: '#F59E0B' } },
  { name: 'Graphite', theme: { header: '#111827', hero: '#1F2937', shop: '', contact: '#374151', accent: '#22D3EE' } },
  { name: 'Violet edge', theme: { header: '#4C1D95', hero: '#6D28D9', shop: '', contact: '#8B5CF6', accent: '#F472B6' } },
  { name: 'Terracotta', theme: { header: '#7C2D12', hero: '#C2410C', shop: '', contact: '#F97316', accent: '#F59E0B' } },
  { name: 'Fresh mint', theme: { header: '', hero: '#D1FAE5', shop: '', contact: '#059669', accent: '#059669' } },
]

const PRESET_HEXES = ['#25D366', '#0F766E', '#2563EB', '#4F46E5', '#D97706', '#E11D48', '#334155', '#111827']

function cleanHex(v: string): string {
  return v.replace(/[^#0-9a-fA-F]/g, '').slice(0, 7)
}

// The preview iframe is a real page load, so unsaved edits travel in the URL
// as URL-safe base64 JSON. Base64 grows the payload by a third, and browsers
// refuse very long URLs, so the heaviest blocks are dropped in turn rather
// than letting a long FAQ break the whole preview.
function encodeSiteDraft(draft: Record<string, unknown>): string {
  const encode = (value: unknown) => {
    const json = JSON.stringify(value)
    const bytes = new TextEncoder().encode(json)
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }

  const content = (draft.site_content || {}) as Record<string, unknown>
  const attempts: Record<string, unknown>[] = [
    draft,
    { ...draft, site_content: { ...content, faq: [] } },
    { ...draft, site_content: { ...content, faq: [], hours: [] } },
    { ...draft, site_content: { ...content, faq: [], hours: [], gallery: [] } },
  ]
  let encoded = ''
  for (const attempt of attempts) {
    encoded = encode(attempt)
    if (encoded.length <= 11000) break
  }
  return encoded
}

function sortDays(rows: SiteHoursEntry[]): SiteHoursEntry[] {
  const order = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  return rows
    .filter((row, i) => rows.findIndex(r => r.day === row.day) === i)
    .slice(0, 7)
    .sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day))
}

// Collapsible card. Every block on this page uses it so the editor stays short
// and the page reads as a list of clearly named sections.
function Section({
  title,
  desc,
  action,
  defaultOpen = false,
  children,
}: {
  title: string
  desc?: string
  action?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white shadow-card">
      <div className="flex w-full items-start gap-3 px-5 py-4">
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-text-primary">{title}</span>
            {desc && <span className="mt-0.5 block text-xs text-text-secondary">{desc}</span>}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`mt-0.5 h-4 w-4 shrink-0 text-text-secondary transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {action && <div className="flex shrink-0 items-center">{action}</div>}
      </div>
      {open && <div className="border-t border-gray-100 px-5 pb-5 pt-4">{children}</div>}
    </div>
  )
}

export default function PortalSite({
  businessId,
  businessSlug,
  businessName,
  generateSite: generateSiteProp,
  siteHero,
  siteServices,
  siteContactEmail,
  siteTheme,
  siteSocials,
  siteContent,
  themeGallery,
  category,
  saveEndpoint = '/api/portal/site',
  aiEnabled = true,
}: {
  businessId: string
  businessSlug: string
  businessName: string
  generateSite: boolean
  siteHero: string
  siteServices: string
  siteContactEmail: string
  siteTheme?: Partial<SiteTheme> | null
  category?: string | null
  siteSocials?: Partial<Record<SocialKey, string>> | null
  siteContent?: SiteContentBlocks | null
  themeGallery?: WebsiteThemeMeta[] | null
  // The admin portal reuses this editor against its own authed endpoint and
  // names the business in the payload instead of relying on a portal session.
  saveEndpoint?: string
  aiEnabled?: boolean
}) {
  const router = useRouter()
  const [hero, setHero] = useState(siteHero)
  const [services, setServices] = useState(siteServices)
  const [contactEmail, setContactEmail] = useState(siteContactEmail)
  const [siteEnabled, setSiteEnabled] = useState(generateSiteProp)
  const [theme, setTheme] = useState<SiteTheme>({
    header: siteTheme?.header || '',
    hero: siteTheme?.hero || '',
    shop: siteTheme?.shop || '',
    contact: siteTheme?.contact || '',
    accent: siteTheme?.accent || '',
    design: siteTheme?.design || '',
    font: siteTheme?.font || '',
    orientation: siteTheme?.orientation || '',
    overlay: siteTheme?.overlay || '',
    headerStyle: siteTheme?.headerStyle || '',
    heroShade: siteTheme?.heroShade || '',
    heroName: siteTheme?.heroName || '',
    scrollWords: siteTheme?.scrollWords || '',
    scrollShow: siteTheme?.scrollShow || '',
    enrollWords: siteTheme?.enrollWords || '',
    enrollShow: siteTheme?.enrollShow || '',
    enrollColor: siteTheme?.enrollColor || '',
    enrollOutline: siteTheme?.enrollOutline || '',
  })
  const [prevDesign, setPrevDesign] = useState('')
  const [socials, setSocials] = useState<Record<SocialKey, string>>({
    twitter: siteSocials?.twitter || '',
    instagram: siteSocials?.instagram || '',
    facebook: siteSocials?.facebook || '',
    linkedin: siteSocials?.linkedin || '',
    tiktok: siteSocials?.tiktok || '',
    youtube: siteSocials?.youtube || '',
  })
  const [socialTicked, setSocialTicked] = useState<Record<SocialKey, boolean>>({
    twitter: !!siteSocials?.twitter,
    instagram: !!siteSocials?.instagram,
    facebook: !!siteSocials?.facebook,
    linkedin: !!siteSocials?.linkedin,
    tiktok: !!siteSocials?.tiktok,
    youtube: !!siteSocials?.youtube,
  })

  // Editor state synced after AI generates so hours/gallery survive.
  const [tagline, setTagline] = useState(siteContent?.tagline || '')
  const [sections, setSections] = useState<Record<string, boolean>>(() => {
    const saved = siteContent?.sections || {}
    const initial: Record<string, boolean> = {}
    for (const { key } of SECTION_TOGGLES) initial[key] = saved[key] !== false
    return initial
  })
  const [faq, setFaq] = useState<SiteFaqEntry[]>(
    siteContent?.faq && siteContent.faq.length ? siteContent.faq : [],
  )
  const [hours, setHours] = useState<SiteHoursEntry[]>(() => {
    const set = siteContent?.hours && siteContent.hours.length ? siteContent.hours : DAYS.map(day => ({ day, open: '', close: '' }))
    return DAYS.map(day => set.find(h => h.day === day) || ({ day, open: '', close: '' } as SiteHoursEntry))
  })
  const [gallery, setGallery] = useState<string[]>(siteContent?.gallery || [])
  const [textStyle, setTextStyle] = useState<SiteTextStyleMap>(() => siteContent?.textStyle || {})

  function updateSectionTextStyle(
    section: SiteTextStyleSection,
    key: SectionTextStyleKey,
    value: string,
  ) {
    setTextStyle(prev => {
      const nextSection = { ...(prev[section] || {}) }
      if (value) nextSection[key] = value
      else delete nextSection[key]
      const next = { ...prev }
      if (Object.keys(nextSection).length > 0) next[section] = nextSection
      else delete next[section]
      return next
    })
  }

  function setSectionTextHidden(section: SiteTextStyleSection, hidden: boolean) {
    setTextStyle(prev => {
      const nextSection = { ...(prev[section] || {}) }
      if (hidden) nextSection.hidden = true
      else delete nextSection.hidden
      const next = { ...prev }
      if (Object.keys(nextSection).length > 0) next[section] = nextSection
      else delete next[section]
      return next
    })
  }

  function clearSectionTextStyle(section: SiteTextStyleSection) {
    setTextStyle(prev => {
      const next = { ...prev }
      delete next[section]
      return next
    })
  }
  const [visuals, setVisuals] = useState<SiteVisuals>({
    hero: siteContent?.visuals?.hero || '',
    services: siteContent?.visuals?.services || '',
    contact: siteContent?.visuals?.contact || '',
  })
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewKey, setPreviewKey] = useState(0)
  // Unsaved state for the live preview pane (debounced, never saved).
  const [draftParam, setDraftParam] = useState('')

  const payload = () => ({
    businessId,
    generate_site: siteEnabled,
    site_hero: hero,
    site_services: services,
    site_contact_email: contactEmail,
    site_theme: theme,
    site_socials: socials,
    site_content: {
      tagline,
      faq: faq.filter(f => f.q.trim() && f.a.trim()),
      hours: sortDays(hours.filter(h => (h.open && h.close) ? true : h.open === '' && h.close === '')),
      gallery,
      visuals: {
        hero: visuals.hero || '',
        services: visuals.services || '',
        contact: visuals.contact || '',
      },
      sections: Object.fromEntries(SECTION_TOGGLES.map(({ key }) => [key, sections[key] !== false])),
      textStyle,
    },
  })

  async function handleDesignAi() {
    setBusy(true)
    setGenerating(true)
    setError('')
    setNotice('')
    try {
      const res = await fetch(saveEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, design_ai: true }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'AI design pick failed')
        return
      }
      if (data.site_theme) setTheme((t) => ({ ...t, design: data.site_theme.design || '', font: data.site_theme.font || '' }))
      setNotice(`AI picked the "${data.site_theme?.design || 'classic'}" design. Press Save to apply.`)
      router.refresh()
    } catch {
      setError('AI design pick failed. Check your connection and try again.')
    } finally {
      setBusy(false)
      setGenerating(false)
    }
  }

  async function handleSave(ai = false, overrides?: { theme?: SiteTheme }) {
    setBusy(true)
    setGenerating(ai)
    setError('')
    setNotice('')
    try {
      const base = payload()
      if (overrides?.theme) base.site_theme = overrides.theme
      const res = await fetch(saveEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ai ? { ...base, generate_ai: true } : base),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not save site settings')
        return
      }
      if (ai && data.site_content) {
        const fresh = data.site_content as SiteContentBlocks
        if (fresh.tagline) setTagline(fresh.tagline)
        if (fresh.faq) setFaq(fresh.faq)
      }
      setNotice(ai ? 'AI content generated and saved.' : 'Site settings saved. Changes are live now.')
      setSocialTicked({
        twitter: !!socials.twitter,
        instagram: !!socials.instagram,
        facebook: !!socials.facebook,
        linkedin: !!socials.linkedin,
        tiktok: !!socials.tiktok,
        youtube: !!socials.youtube,
      })
      setPreviewKey(k => k + 1)
      router.refresh()
    } catch {
      setError('Could not save site settings. Check your connection and try again.')
    } finally {
      setBusy(false)
      setGenerating(false)
    }
  }

  function applyRegistryTheme(meta: WebsiteThemeMeta) {
    if (busy) return
    const next: SiteTheme = { ...theme, design: meta.id }
    setPrevDesign(theme.design || 'classic')
    setTheme(next)
    handleSave(false, { theme: next })
  }

  function undoRegistryTheme() {
    if (busy || !prevDesign) return
    const next: SiteTheme = { ...theme, design: prevDesign === 'classic' ? '' : prevDesign }
    setPrevDesign('')
    setTheme(next)
    handleSave(false, { theme: next })
  }

  function addGalleryImage(image: { url: string }) {
    setError('')
    setNotice('')
    setGallery(previous => (previous.length < 8 ? [...previous, image.url] : previous))
  }

  function setVisual(key: keyof SiteVisuals, image: { url: string }) {
    setError('')
    setNotice('')
    setVisuals(previous => ({ ...previous, [key]: image.url }))
  }

  const activeRegistryMeta = themeGallery?.find(m => m.id === theme.design) || null
  // Category-aware ordering: recommended templates first, any template still selectable.
  const designOrder = themeOrderFor(category || null)
  const orderedDesigns = [...SITE_DESIGNS].sort((a, b) => {
    const ai = designOrder.indexOf(a.key as SiteDesignKey)
    const bi = designOrder.indexOf(b.key as SiteDesignKey)
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
  })

  // Keep the preview in step with the editor. 300ms is short enough to feel
  // instant when dragging a colour picker, long enough not to reload the pane
  // on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDraftParam(encodeSiteDraft({
        site_hero: hero,
        site_services: services,
        site_contact_email: contactEmail,
        site_theme: theme,
        site_socials: socials,
        site_content: {
          tagline,
          faq: faq.filter(f => f.q.trim() && f.a.trim()),
          hours: sortDays(hours.filter(h => (h.open && h.close) ? true : h.open === '' && h.close === '')),
          gallery,
          visuals,
          sections: Object.fromEntries(SECTION_TOGGLES.map(({ key }) => [key, sections[key] !== false])),
          textStyle,
        },
      }))
    }, 300)
    return () => clearTimeout(timer)
  }, [hero, services, contactEmail, theme, socials, tagline, faq, hours, gallery, visuals, sections, textStyle])

  // The preview route resolves a theme by id, so the pane has to carry the
  // currently selected design or it renders nothing. It also accepts unsaved
  // content (draft), which is why the pane works before the site is applied.
  const previewParams = new URLSearchParams({ preview: '1', branch: businessId })
  if (theme.design) previewParams.set('theme', theme.design)
  if (theme.orientation) previewParams.set('orientation', theme.orientation)
  if (draftParam) previewParams.set('draft', draftParam)
  const previewSrc = `/site-preview/${businessSlug}?${previewParams.toString()}`

  return (
    <div className="space-y-6 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
      <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-text-primary">Website</h2>
        <p className="text-xs text-text-secondary mt-0.5">
          Control the automatic website your customers see. The shop listing is managed from the Shop tab.
        </p>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-text-primary">Automatic website</p>
            <p className="text-xs text-text-secondary mt-0.5">Generate a website for {businessName} when customers browse your shop.</p>
          </div>
          <button
            type="button"
            onClick={() => setSiteEnabled(!siteEnabled)}
            className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${siteEnabled ? 'bg-whatsapp-500' : 'bg-gray-300'}`}
            role="switch"
            aria-checked={siteEnabled}
            aria-label="Toggle automatic website"
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${siteEnabled ? 'translate-x-5' : ''}`} />
          </button>
        </div>
        <p className="text-[11px] text-text-secondary mt-3">
          {siteEnabled
            ? 'Your website is live and customers can browse your shop.'
            : 'Your website is turned off. Customers will see your existing website link instead.'}
        </p>
      </div>

        <Section
          title="Visible sections"
          desc="Switch a whole band off. A hidden band leaves the live page and its menu behind. To hide only the words and keep the background, use the switches in Text styles."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SECTION_TOGGLES.map(({ key, label, hint }) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 rounded-xl border border-gray-200/80 bg-surface px-3.5 py-3 cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-text-primary">{label}</span>
                  <span className="block text-[11px] text-text-secondary">{hint}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sections[key] !== false}
                  aria-label={`Show ${label} section`}
                  onClick={() => setSections(prev => ({ ...prev, [key]: prev[key] === false }))}
                  className={`relative w-11 h-6 shrink-0 rounded-full transition-colors duration-200 ${
                    sections[key] !== false ? 'bg-whatsapp-500' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${
                      sections[key] !== false ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </label>
            ))}
          </div>
        </Section>

        <Section
          title="Text styles"
          desc="Style one text block at a time: colour, outline, size and font. The switch at the bottom hides just the words; the section background stays. Leave a field on Default to keep the theme's own look."
        >
          <div className="space-y-3">
            {SECTION_TEXT_STYLE_TARGETS.map(({ key, label, hint }) => {
              const style = textStyle[key] || {}
              const showText = style.hidden !== true
              const hasStyle = Object.values(style).some(Boolean)
              return (
                <div key={key} className="rounded-xl border border-gray-200/80 bg-surface p-3.5">
                  <div className="mb-2.5 flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-text-primary">{label}</span>
                      <span className="block text-[11px] text-text-secondary">{hint}</span>
                    </span>
                    {hasStyle && (
                      <button
                        type="button"
                        onClick={() => clearSectionTextStyle(key)}
                        className="shrink-0 text-[11px] font-semibold text-text-secondary underline underline-offset-2 hover:text-text-primary"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="block text-[11px] font-medium text-text-secondary mb-1">Text colour</span>
                      <input
                        type="color"
                        value={style.color || '#000000'}
                        onChange={(e) => updateSectionTextStyle(key, 'color', e.target.value.toUpperCase())}
                        className="h-8 w-full rounded-lg border border-gray-200/80 bg-white p-1"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[11px] font-medium text-text-secondary mb-1">Outline colour</span>
                      <input
                        type="color"
                        value={style.outline || '#000000'}
                        onChange={(e) => updateSectionTextStyle(key, 'outline', e.target.value.toUpperCase())}
                        className="h-8 w-full rounded-lg border border-gray-200/80 bg-white p-1"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[11px] font-medium text-text-secondary mb-1">Text size</span>
                      <select
                        value={style.size || ''}
                        onChange={(e) => updateSectionTextStyle(key, 'size', e.target.value)}
                        className="input text-xs"
                      >
                        <option value="">Theme default</option>
                        {SECTION_TEXT_SIZES.map(s => (
                          <option key={s.key} value={s.key}>{s.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-[11px] font-medium text-text-secondary mb-1">Font</span>
                      <select
                        value={style.font || ''}
                        onChange={(e) => updateSectionTextStyle(key, 'font', e.target.value)}
                        className="input text-xs"
                      >
                        <option value="">Theme default</option>
                        {SITE_FONTS.map(f => (
                          <option key={f.key} value={f.key}>{f.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-200/80 pt-3">
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-text-primary">Show this text</span>
                      <span className="block text-[11px] text-text-secondary">
                        Off hides these words only. The section background stays.
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showText}
                      aria-label={`Show ${label} text`}
                      onClick={() => setSectionTextHidden(key, showText)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
                        showText ? 'bg-whatsapp-500' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          showText ? 'translate-x-5' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </Section>

        <Section
          title="Design"
          desc="Pick a template, then fine-tune the font and layout. Applying a website theme replaces the look in one tap."
          defaultOpen
          action={
            aiEnabled ? (
          <button
            type="button"
            onClick={handleDesignAi}
            disabled={busy}
            className="rounded-full px-4 py-2 text-xs font-bold text-white bg-text-primary hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
          >
            {generating ? 'Thinking…' : (<><Sparkles className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />Let AI decide</>)}
          </button>
            ) : undefined
          }
        >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {orderedDesigns.map(d => {
            const active = (theme.design || 'classic') === d.key
            const DesignIcon = DESIGN_ICONS[d.key] || LayoutTemplate
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setTheme((prev) => ({ ...prev, design: d.key, font: prev.font || d.defaultFont }))}
                className={`text-left rounded-xl border p-3 transition-all ${
                  active
                    ? 'border-whatsapp-500 bg-whatsapp-50 ring-1 ring-whatsapp-400'
                    : 'border-gray-200/80 bg-surface hover:border-whatsapp-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-bold text-text-primary">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${active ? 'bg-whatsapp-500 text-white' : 'bg-white text-text-secondary ring-1 ring-gray-200'}`}>
                      <DesignIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    {d.label}
                  </span>
                  {active && <Check className="h-4 w-4 text-whatsapp-600" aria-hidden="true" />}
                </div>
                <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{d.desc}</p>
              </button>
            )
          })}
        </div>
        {themeGallery && themeGallery.length > 0 && (
          <div className="mt-5 border-t border-gray-100 pt-5">
            <h4 className="text-sm font-bold text-text-primary">Website themes</h4>
            <p className="text-xs text-text-secondary mt-0.5 mb-3">
              Full makeovers: a whole new layout, fonts and motion. Preview one on your live site, then apply it in one tap.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {themeGallery.map(meta => {
                const active = theme.design === meta.id
                return (
                  <div
                    key={meta.id}
                    className={`rounded-xl border p-3 transition-all ${
                      active
                        ? 'border-whatsapp-500 bg-whatsapp-50 ring-1 ring-whatsapp-400'
                        : 'border-gray-200/80 bg-surface hover:border-whatsapp-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-text-primary">{meta.name}</span>
                      {active && <Check className="h-4 w-4 text-whatsapp-600" aria-hidden="true" />}
                    </div>
                    {(meta.preview?.card || meta.preview?.desktop) && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={(meta.preview.card || meta.preview.desktop) as string}
                        alt={`${meta.name} theme preview`}
                        loading="lazy"
                        decoding="async"
                        className="mt-2 w-full aspect-[16/10] object-cover rounded-lg border border-gray-200/80 bg-gray-100"
                      />
                    )}
                    <p className="text-xs text-text-secondary mt-2 leading-relaxed">{meta.description}</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {meta.orientations.map(o => (
                        <span
                          key={o}
                          className="rounded-full bg-white border border-gray-200/80 px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                        >
                          {o}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                      <a
                        href={`/site/${businessSlug}?theme=${meta.id}&preview=1`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-whatsapp-600 underline underline-offset-2 hover:text-whatsapp-700"
                      >
                        Preview on your site ↗
                      </a>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => applyRegistryTheme(meta)}
                        className="rounded-full px-3 py-1.5 text-xs font-bold text-white bg-text-primary hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
                      >
                        {active ? 'Reapply' : 'Use this theme'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            {prevDesign && (theme.design || 'classic') !== prevDesign && (
              <button
                type="button"
                disabled={busy}
                onClick={undoRegistryTheme}
                className="mt-3 text-xs font-semibold text-text-secondary underline underline-offset-2 hover:text-text-primary disabled:opacity-50"
              >
                Undo and go back to {prevDesign}
              </button>
            )}
          </div>
        )}
        <label className="block mt-4">
          <span className="block text-xs font-semibold text-text-primary mb-1.5">Font pairing</span>
          <select
            value={theme.font || ''}
            onChange={(e) => setTheme((prev) => ({ ...prev, font: e.target.value }))}
            className="input text-sm"
          >
            {SITE_FONTS.map(f => (
              <option key={f.key} value={f.key}>{f.label} ({f.desc})</option>
            ))}
          </select>
          <span className="block text-xs text-text-secondary mt-1">Leave as the template default unless you have a brand font taste.</span>
        </label>
        {activeRegistryMeta && (
          <label className="block mt-4">
            <span className="block text-xs font-semibold text-text-primary mb-1.5">Layout orientation</span>
            <select
              value={theme.orientation || ''}
              onChange={(e) => setTheme((prev) => ({ ...prev, orientation: e.target.value }))}
              className="input text-sm"
            >
              <option value="">Auto ({activeRegistryMeta.defaultOrientation})</option>
              {activeRegistryMeta.orientations.map(o => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <span className="block text-xs text-text-secondary mt-1">How the theme arranges its hero and shop. Saved when you press Save website settings below.</span>
          </label>
        )}
        <div className="mt-5 border-t border-gray-100 pt-5 space-y-4">
          <h4 className="text-sm font-bold text-text-primary">Hero &amp; scrolling text</h4>
          <label className="block">
            <span className="block text-xs font-semibold text-text-primary mb-1.5">Business name in the hero</span>
            <select
              value={theme.heroName || ''}
              onChange={(e) => setTheme((prev) => ({ ...prev, heroName: e.target.value }))}
              className="input text-sm"
            >
              <option value="">Keep the big name</option>
              <option value="keep">Keep the big name</option>
              <option value="remove">Hide it from the hero</option>
            </select>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={theme.heroShade === '1'}
              onChange={(e) => setTheme((prev) => ({ ...prev, heroShade: e.target.checked ? '1' : '' }))}
            />
            Darken the hero image on desktop too
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-text-primary mb-1.5">Scrolling text</span>
            <input
              type="text"
              value={theme.scrollWords || ''}
              maxLength={120}
              onChange={(e) => setTheme((prev) => ({ ...prev, scrollWords: e.target.value }))}
              placeholder="e.g. Enrolling now for the new term"
              className="input text-sm"
            />
            <span className="block text-xs text-text-secondary mt-1">Shown just below the hero on themes that support it.</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={theme.scrollShow !== '0'}
              onChange={(e) => setTheme((prev) => ({ ...prev, scrollShow: e.target.checked ? '' : '0' }))}
            />
            Show the scrolling text
          </label>
        </div>
        <div className="mt-5 border-t border-gray-100 pt-5 space-y-4">
          <h4 className="text-sm font-bold text-text-primary">Enrolment banner</h4>
          <label className="block">
            <span className="block text-xs font-semibold text-text-primary mb-1.5">Banner wording</span>
            <input
              type="text"
              value={theme.enrollWords || ''}
              maxLength={120}
              onChange={(e) => setTheme((prev) => ({ ...prev, enrollWords: e.target.value }))}
              placeholder="e.g. Enrol on WhatsApp to start booking →"
              className="input text-sm"
            />
          </label>
          <label className="flex items-center gap-2.5 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={theme.enrollShow !== '0'}
              onChange={(e) => setTheme((prev) => ({ ...prev, enrollShow: e.target.checked ? '' : '0' }))}
            />
            Show the enrolment banner
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="block text-xs font-semibold text-text-primary mb-1.5">Banner colour</span>
              <input
                type="color"
                value={theme.enrollColor || '#1D4ED8'}
                onChange={(e) => setTheme((prev) => ({ ...prev, enrollColor: e.target.value.toUpperCase() }))}
                className="h-9 w-full rounded-lg border border-gray-200/80 bg-white p-1"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-text-primary mb-1.5">Outline colour</span>
              <input
                type="color"
                value={theme.enrollOutline || '#111827'}
                onChange={(e) => setTheme((prev) => ({ ...prev, enrollOutline: e.target.value.toUpperCase() }))}
                className="h-9 w-full rounded-lg border border-gray-200/80 bg-white p-1"
              />
            </label>
          </div>
        </div>
        <p className="text-xs text-text-secondary mt-3">
          These options are saved with your theme when you press Save website settings below.
        </p>
        </Section>

        <Section
          title="Colours"
          desc="Quick-pick a colour scheme, or fine-tune each section. Changes go live when you save."
          defaultOpen
        >
        <div className="grid grid-cols-2 gap-2 mb-4">
          {PALETTES.map(p => {
            const active =
              theme.header === (p.theme.header || '') &&
              theme.accent === p.theme.accent &&
              theme.contact === p.theme.contact
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => { setTheme(t => ({ ...t, ...p.theme })); setNotice('') }}
                aria-pressed={active}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${active ? 'border-whatsapp-500 bg-whatsapp-50/60 ring-1 ring-whatsapp-400' : 'border-gray-200/80 bg-surface hover:border-whatsapp-400 hover:bg-whatsapp-50'}`}
              >
                <span className="flex shrink-0 -space-x-1">
                  {[p.theme.header || '#ffffff', p.theme.accent, p.theme.contact].slice(0, 3).map((c, i) => (
                    <span key={i} className="w-4 h-4 rounded-full border border-white shadow-sm" style={{ backgroundColor: c || '#e5e7eb' }} />
                  ))}
                </span>
                <span className={`truncate text-[11.5px] font-semibold ${active ? 'text-whatsapp-700' : 'text-text-primary'}`}>{p.name}</span>
              </button>
            )
          })}
        </div>
        <div className="space-y-4">
          {THEME_ROWS.map(row => (
            <div key={row.key} className="rounded-2xl border border-gray-200/80 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-text-primary">{row.label}</p>
                  <p className="text-[11px] text-text-secondary mt-0.5">{row.hint}</p>
                </div>
                {theme[row.key] !== '' && (
                  <button
                    type="button"
                    onClick={() => setTheme(t => ({ ...t, [row.key]: '' }))}
                    className="text-[11px] font-medium text-text-secondary hover:text-text-primary underline underline-offset-2 shrink-0"
                  >
                    Reset to default
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 mt-2.5">
                <input
                  type="color"
                  value={theme[row.key] || '#ffffff'}
                  onChange={e => { setTheme(t => ({ ...t, [row.key]: e.target.value.toUpperCase() })); setNotice('') }}
                  aria-label={`${row.label} colour`}
                  className="w-10 h-10 rounded-xl border border-gray-200 bg-white p-1 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={theme[row.key]}
                  onChange={e => { setTheme(t => ({ ...t, [row.key]: cleanHex(e.target.value) })); setNotice('') }}
                  placeholder="Default"
                  className="input-field w-28 font-mono text-sm shrink-0"
                  maxLength={7}
                  spellCheck={false}
                />
                <div className="flex flex-wrap gap-1.5 min-w-0">
                  {PRESET_HEXES.map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => { setTheme(t => ({ ...t, [row.key]: p })); setNotice('') }}
                      aria-label={`Use preset ${p}`}
                      className={`w-6 h-6 rounded-full border transition-transform hover:scale-110 ${theme[row.key].toUpperCase() === p ? 'ring-2 ring-offset-1 ring-whatsapp-600 border-transparent' : 'border-gray-200'}`}
                      style={{ backgroundColor: p }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-text-secondary mt-3">
          Tip: for dark colours the text on your website switches to white automatically.
        </p>
        <div className="rounded-2xl border border-gray-200/80 p-3.5 mt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text-primary">Cover overlay</p>
              <p className="text-[11px] text-text-secondary mt-0.5">How much the cover photo is dimmed behind your hero text. Slide left to show more photo.</p>
            </div>
            <span className="shrink-0 rounded-full bg-surface px-2 py-1 text-[11px] font-bold tabular-nums text-text-primary">{theme.overlay || '50'}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={theme.overlay || '50'}
            onChange={e => { setTheme(t => ({ ...t, overlay: e.target.value })); setNotice('') }}
            aria-label="Cover overlay strength"
            className="mt-3 w-full accent-whatsapp-600"
          />
          <div className="mt-1 flex justify-between text-[10px] text-text-secondary">
            <span>Clear photo</span>
            <span>Solid</span>
          </div>
        </div>
        <div className="rounded-2xl border border-gray-200/80 p-3.5 mt-4">
          <div className="flex items-start gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface text-text-secondary">
              <PanelTop className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-text-primary">Top bar</p>
              <p className="text-[11px] text-text-secondary mt-0.5">How the navigation sits over your cover photo. Applies to Classic-family themes.</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-surface p-1">
            {[
              { key: 'solid', label: 'Solid', Icon: PanelTop },
              { key: 'glass', label: 'Glass', Icon: Layers },
              { key: 'clear', label: 'Clear', Icon: Droplets },
            ].map(({ key, label, Icon }) => {
              const active = (theme.headerStyle || 'glass') === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setTheme(prev => ({ ...prev, headerStyle: key })); setNotice('') }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors ${
                    active ? 'bg-white text-text-primary shadow-sm ring-1 ring-gray-200' : 'text-text-secondary hover:text-text-primary'
                  }`}
                  aria-pressed={active}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              )
            })}
          </div>
        </div>
        </Section>

        <Section
          title="Tagline"
          desc="The big headline on your opening section."
          action={
            aiEnabled ? (
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={busy || generating}
            className="rounded-full border border-whatsapp-300 bg-whatsapp-50 px-4 py-2 text-xs font-bold text-whatsapp-800 hover:bg-whatsapp-100 transition-colors disabled:opacity-60 shrink-0"
          >
            {generating ? 'Generating…' : (<><Sparkles className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />Generate with AI</>)}
          </button>
            ) : undefined
          }
        >
        <input
          type="text"
          value={tagline}
          onChange={e => { setTagline(e.target.value.slice(0, 140)); setNotice('') }}
          className="input-field w-full"
          placeholder="Quality plumbing, right when you need it"
          maxLength={140}
        />
        <p className="text-[11px] text-text-secondary mt-2">
          {aiEnabled
            ? 'Generates a fresh tagline + starter FAQ. It won’t touch your opening hours or photos.'
            : 'Saved with the rest of the website settings.'}
        </p>
        </Section>

        <Section
          title="Hero and services"
          desc="The intro text and the service cards on your website."
        >
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1.5">Hero / bio text</label>
          <textarea
            value={hero}
            onChange={e => { setHero(e.target.value); setNotice('') }}
            rows={4}
            className="input-field resize-none w-full"
            placeholder="Tell customers who you are and what you offer…"
          />
          <p className="text-[11px] text-text-secondary mt-1">{hero.length}/2000 characters</p>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-text-primary mb-1.5">Services overview</label>
          <textarea
            value={services}
            onChange={e => { setServices(e.target.value); setNotice('') }}
            rows={4}
            className="input-field resize-none w-full"
            placeholder={'Describe the services you offer…\nTip: start lines with "- " to show each one as a card on your website.'}
          />
          <p className="text-[11px] text-text-secondary mt-1">{services.length}/2000 characters</p>
        </div>
        </Section>

        <Section
          title="Contact and socials"
          desc="Where customers reach you online, shown on your website and profile."
        >
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1.5">Contact email</label>
          <input
            type="email"
            value={contactEmail}
            onChange={e => { setContactEmail(e.target.value); setNotice('') }}
            className="input-field w-full"
            placeholder="you@yourbusiness.com"
          />
          <p className="text-[11px] text-text-secondary mt-1">Shown to customers as your contact email on the website.</p>
        </div>
        <div className="space-y-3">
          {SOCIAL_KEYS.map(key => (
            <div key={key} className="rounded-2xl border border-gray-200/80 p-3.5">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={socialTicked[key]}
                  onChange={e => { setSocialTicked(t => ({ ...t, [key]: e.target.checked })); setNotice('') }}
                  className="w-4 h-4 accent-whatsapp-600 shrink-0"
                />
                <span className="flex items-center gap-2 text-sm font-medium text-text-primary">
                  <SocialIcon platform={key} className="w-4 h-4 text-text-secondary" />
                  I have a {SOCIAL_META[key].label} page
                </span>
              </label>
              {socialTicked[key] && (
                <input
                  type="url"
                  value={socials[key]}
                  onChange={e => { setSocials(s => ({ ...s, [key]: e.target.value.slice(0, 200) })); setNotice('') }}
                  placeholder={SOCIAL_META[key].placeholder}
                  className="input-field w-full mt-2.5 text-sm"
                />
              )}
            </div>
          ))}
        </div>
        <p className="text-[11px] text-text-secondary mt-3">
          Only links matching the network&apos;s web address are saved. Untick a network to remove it.
        </p>
        </Section>

        <Section
          title="FAQ"
          desc="Common questions customers ask (up to 8)."
          action={
          <button
            type="button"
            onClick={() => { if (faq.length < 8) setFaq(f => [...f, { q: '', a: '' }]); setNotice('') }}
            disabled={faq.length >= 8}
            className="text-xs font-bold text-whatsapp-700 border border-whatsapp-200 rounded-full px-3.5 py-1.5 hover:bg-whatsapp-50 disabled:opacity-50 transition-colors shrink-0"
          >
            + Add question
          </button>
          }
        >
        {faq.length === 0 && (
          <p className="text-xs text-text-secondary">No FAQ yet. Use ✨ Generate with AI to create a starter set, or add your own.</p>
        )}
        <div className="space-y-3">
          {faq.map((f, i) => (
            <div key={i} className="rounded-2xl border border-gray-200/80 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Question {i + 1}</span>
                <button
                  type="button"
                  onClick={() => setFaq(list => list.filter((_, j) => j !== i))}
                  className="text-[11px] font-medium text-red-600 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={f.q}
                onChange={e => { setFaq(list => list.map((x, j) => (j === i ? { ...x, q: e.target.value.slice(0, 220) } : x))); setNotice('') }}
                placeholder="What are your prices?"
                className="input-field w-full text-sm"
              />
              <textarea
                value={f.a}
                onChange={e => { setFaq(list => list.map((x, j) => (j === i ? { ...x, a: e.target.value.slice(0, 800) } : x))); setNotice('') }}
                placeholder="Your answer…"
                rows={2}
                className="input-field resize-none w-full text-sm mt-2"
              />
            </div>
          ))}
        </div>
        </Section>

        <Section
          title="Opening hours"
          desc="Tick the days you are open and set the times. Unticked days show as closed."
        >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {hours.map((h, i) => {
            const open = h.open !== '' && h.close !== ''
            return (
              <div key={h.day} className="flex items-center gap-2.5 rounded-2xl border border-gray-200/80 px-3.5 py-2.5">
                <label className="flex items-center gap-2 shrink-0 w-[104px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={open}
                    onChange={e => { setHours(rows => rows.map((x, j) => (j === i ? { ...x, open: e.target.checked ? '08:00' : '', close: e.target.checked ? '17:00' : '' } : x))); setNotice('') }}
                    className="w-4 h-4 accent-whatsapp-600"
                  />
                  <span className={`text-sm font-medium truncate ${open ? 'text-text-primary' : 'text-text-secondary'}`}>{h.day}</span>
                </label>
                {open ? (
                  <div className="flex items-center gap-1.5 ml-auto">
                    <input
                      type="time"
                      value={h.open}
                      onChange={e => { setHours(rows => rows.map((x, j) => (j === i ? { ...x, open: e.target.value } : x))); setNotice('') }}
                      className="input-field w-[104px] px-2 text-sm"
                      aria-label={`${h.day} opening time`}
                    />
                    <span className="text-xs text-text-secondary">–</span>
                    <input
                      type="time"
                      value={h.close}
                      onChange={e => { setHours(rows => rows.map((x, j) => (j === i ? { ...x, close: e.target.value } : x))); setNotice('') }}
                      className="input-field w-[104px] px-2 text-sm"
                      aria-label={`${h.day} closing time`}
                    />
                  </div>
                ) : (
                  <span className="ml-auto text-xs text-text-secondary/70">Closed</span>
                )}
              </div>
            )
          })}
        </div>
        </Section>

        <Section
          title="Hero & section visuals"
          desc="Pick the image for each section. PNG, JPEG, WebP or an animated GIF (max 6MB)."
        >
        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              { key: 'hero', label: 'Hero banner', hint: 'The cover behind your headline. GIFs play here.' },
              { key: 'services', label: 'Services', hint: 'Shown above your services grid.' },
              { key: 'contact', label: 'Contact', hint: 'Faded in behind the contact block.' },
            ] as { key: keyof SiteVisuals; label: string; hint: string }[]
          ).map(slot => {
            const value = visuals[slot.key] || ''
            return (
              <div
                key={slot.key}
                className="rounded-2xl border border-gray-200/80 bg-white/60 p-2.5 shadow-[0_6px_18px_rgba(15,23,42,0.05),inset_0_1px_0_white]"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-gray-100 bg-surface">
                  {value ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={value} alt={slot.label} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[11px] text-text-secondary/70">
                      Automatic image
                    </div>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-text-primary">{slot.label}</p>
                    <p className="truncate text-[10px] text-text-secondary">{slot.hint}</p>
                  </div>
                  {value && (
                    <button
                      type="button"
                      onClick={() => setVisuals(v => ({ ...v, [slot.key]: '' }))}
                      className="shrink-0 rounded-lg border border-gray-200 px-2 py-1 text-[10px] font-semibold text-red-600 transition-colors hover:border-red-200 hover:bg-red-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="mt-2">
                  <ImageUploader
                    endpoint="/api/upload"
                    variant="compact"
                    label={value ? 'Replace image' : 'Upload image'}
                    hint="PNG, JPEG, WebP or GIF · 6MB max"
                    onUploaded={image => setVisual(slot.key, image)}
                    onError={setError}
                  />
                </div>
              </div>
            )
          })}
        </div>
        </Section>

        <Section
          title="Photos"
          desc="Up to 8 photos of your work or products (PNG, JPEG, WebP or GIF, max 6MB each)."
        >
        <div className="flex flex-wrap gap-3">
          {gallery.map((url, i) => (
            <div key={url + i} className="group relative h-20 w-20 overflow-hidden rounded-2xl border border-gray-200/80 shadow-[0_4px_12px_rgba(15,23,42,0.06),inset_0_1px_0_white]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Gallery photo ${i + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setGallery(g => g.filter((_, j) => j !== i))}
                aria-label={`Remove gallery photo ${i + 1}`}
                className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-[10px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <ImageUploader
            endpoint="/api/upload"
            multiple
            maxBytes={6 * 1024 * 1024}
            limit={Math.max(0, 8 - gallery.length)}
            label="Add photos"
            hint="Up to 8 photos · PNG, JPEG, WebP or GIF · 6MB each"
            onUploaded={addGalleryImage}
            onError={setError}
          />
        </div>
        </Section>

      {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{error}</p>}
      {notice && <p className="text-xs text-whatsapp-700 bg-whatsapp-50 border border-whatsapp-200 rounded-xl px-4 py-2.5 animate-fade-in">{notice}</p>}

      <button
        onClick={() => handleSave(false)}
        disabled={busy || generating}
        className="btn-primary w-full py-3 text-[16px] disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Save website settings'}
      </button>
      </div>

      <aside className="hidden lg:block" aria-label="Live site preview">
        <div className="sticky top-6">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-3 shadow-card">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-text-primary">Live preview</p>
              <a
                href={`/site/${businessSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-whatsapp-600 hover:underline"
              >
                Open full site ↗
              </a>
            </div>
            <iframe
              key={previewKey}
              title={`Live preview of the ${businessName} website`}
              src={previewSrc}
              className="w-full rounded-xl border border-gray-100 bg-white"
              style={{ height: 'min(78vh, 720px)' }}
              loading="lazy"
            />
            <p className="mt-2 text-[11px] text-text-secondary">Live preview — updates as you edit. Nothing goes live until you save.</p>
          </div>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setPreviewOpen(true)}
        className="lg:hidden fixed bottom-20 right-4 z-40 rounded-full bg-text-primary text-white text-xs font-bold px-4 py-3 shadow-lg"
      >
        Live preview
      </button>

      {previewOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50" onClick={() => setPreviewOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 top-14 rounded-t-3xl bg-white flex flex-col shadow-xl animate-slide-up">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
              <p className="text-sm font-bold text-text-primary">Live preview</p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="text-xs font-semibold text-text-secondary hover:text-text-primary"
              >
                Close
              </button>
            </div>
            <iframe
              key={previewKey}
              title={`Live preview of the ${businessName} website (mobile)`}
              src={previewSrc}
              className="w-full flex-1"
            />
            <p className="px-4 py-2 text-[11px] text-text-secondary border-t border-gray-100 shrink-0">Live preview — updates as you edit. Nothing goes live until you save.</p>
          </div>
        </div>
      )}
    </div>
  )
}

