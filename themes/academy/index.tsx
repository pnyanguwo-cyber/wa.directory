'use client'

/* ------------------------------------------------------------------ */
/* Academy — High-Tech Hardware & Gadget Store Theme                     */
/*                                                                     */
/* Artistic gadget aesthetic: Cyber-slate surfaces, electric neon      */
/* accents, dynamic pointer-reactive ambient lighting, real-time      */
/* product search, category filtering, interactive Quick-Inspect      */
/* hardware drawer with live quantity steppers & WhatsApp orders,     */
/* gallery lightbox, and live store telemetry.                         */
/*                                                                     */
/* All styling scoped under [data-theme="academy"] in ./theme.css.       */
/* No Tailwind classes in JSX. Plain <img> tags only.                  */
/* ------------------------------------------------------------------ */

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react'
import './theme.css'
import { sectionTextStyle } from '@/themes/section-style'
import {
  SOCIAL_ICONS,
  SOCIAL_LABELS,
  Placeholder,
  StarRating,
  formatTimestamp,
  getOpenStatus,
  itemOrderHref,
  itemOrderHrefWithQty,
  itemStatus,
  money,
  safeUrl,
  socialHref,
  washStyle,
  whatsappOrderHref,
} from './lib'
import type { ThemeItem, ThemeProps } from './types'
import { siteWording } from '@/lib/site-copy'

const FALLBACK_INK = '#E6EDF3'

/* ------------------------------------------------------------------ */
/* Icons (Pure inline SVGs — zero external icon dependencies)          */
/* ------------------------------------------------------------------ */

function SearchIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zm8 2l-4.35-4.35"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CloseIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5 5l10 10M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BoltIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M11.3 1.5L4 10.5h5.4L8.7 18.5 16 9.5h-5.4l.7-8z" />
    </svg>
  )
}

function ChipIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="5" y="5" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M2 8h3M2 12h3M15 8h3M15 12h3M8 2v3M12 2v3M8 15v3M12 15v3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ShieldCheckIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2l6 2.6v4.8c0 4.2-2.8 8.1-6 9.4-3.2-1.3-6-5.2-6-9.4V4.6L10 2z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 10l2 2 3.5-4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function WhatsAppIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.898 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  )
}

function PhoneIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3 4a1 1 0 0 1 1-1h3.2a1 1 0 0 1 1 .75l.8 3.2a1 1 0 0 1-.25.95l-1.8 1.8a12.8 12.8 0 0 0 5.2 5.2l1.8-1.8a1 1 0 0 1 .95-.25l3.2.8a1 1 0 0 1 .75 1V16a1 1 0 0 1-1 1A14 14 0 0 1 3 4z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ArrowRightIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 10h12M11 5l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ArrowLeftIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M16 10H4M9 5l-5 5 5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ChevronDownIcon(): ReactNode {
  return (
    <svg className="academy-svg-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5 7.5l5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Visual Atoms                                                        */
/* ------------------------------------------------------------------ */

function VerifiedBadge({ title = 'Verified Business' }: { title?: string }): ReactNode {
  return (
    <span className="academy-verified" title={title}>
      <svg className="academy-verified__svg" viewBox="0 0 24 24" aria-hidden="true">
        <path
          className="academy-verified__shield"
          d="M12 2L3 6v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V6l-9-4z"
        />
        <path
          className="academy-verified__check"
          d="M8.5 12.5l2.5 2.5 5-5"
          fill="none"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="academy-verified__text">VERIFIED</span>
    </span>
  )
}

function SectionHead({
  eyebrow,
  title,
  lede,
  code,
  textStyle,
}: {
  eyebrow?: string
  title: string
  lede?: string
  code?: string
  textStyle?: CSSProperties
}): ReactNode {
  return (
    <div className="academy-section__head">
      <div className="academy-section__meta">
        {eyebrow ? <span className="academy-eyebrow">{eyebrow}</span> : null}
        {code ? <span className="academy-tech-code">[{code}]</span> : null}
      </div>
      <h2 className="academy-section__title" style={textStyle}>{title}</h2>
      {lede ? <p className="academy-section__lede" style={textStyle}>{lede}</p> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Reactive Gadget Card                                                */
/* ------------------------------------------------------------------ */

function GadgetCard({
  site,
  item,
  qty,
  onQtyChange,
  onInspect,
}: {
  site: ThemeProps['site']
  item: ThemeItem
  qty: number
  onQtyChange: (id: string, newQty: number) => void
  onInspect: (item: ThemeItem) => void
}): ReactNode {
  const status = itemStatus(item)
  const isOutOfStock = item.availability_status === 'out_of_stock'
  const orderUrl = itemOrderHrefWithQty(site, item, qty)

  return (
    <article className="academy-item">
      {/* Corner Crosshairs */}
      <span className="academy-crosshair academy-crosshair--tl" aria-hidden="true" />
      <span className="academy-crosshair academy-crosshair--tr" aria-hidden="true" />
      <span className="academy-crosshair academy-crosshair--bl" aria-hidden="true" />
      <span className="academy-crosshair academy-crosshair--br" aria-hidden="true" />

      {/* Media Frame with Hover Zoom & Quick-Inspect Trigger */}
      <div
        className="academy-item__media"
        onClick={() => onInspect(item)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onInspect(item)
          }
        }}
        title={`Inspect ${item.name}`}
      >
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} loading="lazy" />
        ) : (
          <Placeholder label={item.name} category={item.category} tone="dark" />
        )}

        <div className="academy-item__badge-row">
          {item.category ? <span className="academy-chip academy-chip--tech">{item.category}</span> : null}
          {status ? (
            <span className={`academy-chip academy-chip--${status.tone}`}>{status.label}</span>
          ) : (
            <span className="academy-chip academy-chip--ok">AVAILABLE</span>
          )}
        </div>

        <div className="academy-item__inspect-overlay">
          <span className="academy-item__inspect-btn">
            <SearchIcon />
            <span>QUICK INSPECT</span>
          </span>
        </div>
      </div>

      {/* Item Body */}
      <div className="academy-item__body">
        <div className="academy-item__header">
          <h3 className="academy-item__name" onClick={() => onInspect(item)}>
            {item.name}
          </h3>
          <span className="academy-item__sku">SKU: {item.id.slice(-6).toUpperCase()}</span>
        </div>

        {item.description ? <p className="academy-item__desc">{item.description}</p> : null}
      </div>

      {/* Item Foot: Reactive Quantity Stepper & Direct WhatsApp Order */}
      <div className="academy-item__foot">
        <div className="academy-item__pricing">
          <span className="academy-item__price-label">UNIT PRICE</span>
          <span className="academy-item__price">{money(item)}</span>
        </div>

        {!site.voiceOnly && !isOutOfStock && item.price_type !== 'on_request' ? (
          <div className="academy-stepper" aria-label="Order Quantity">
            <button
              type="button"
              className="academy-stepper__btn"
              onClick={() => onQtyChange(item.id, Math.max(1, qty - 1))}
              disabled={qty <= 1}
              aria-label="Decrease quantity"
            >
              –
            </button>
            <span className="academy-stepper__value">{qty}</span>
            <button
              type="button"
              className="academy-stepper__btn"
              onClick={() => onQtyChange(item.id, Math.min(99, qty + 1))}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        ) : null}

        {orderUrl ? (
          <a
            className={`academy-btn ${isOutOfStock ? 'academy-btn--soft' : 'academy-btn--cta'} academy-item__order`}
            href={orderUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {site.voiceOnly ? (
              <>
                <PhoneIcon />
                <span>Call to Order</span>
              </>
            ) : isOutOfStock ? (
              <span>Notify on WhatsApp</span>
            ) : (
              <>
                <WhatsAppIcon />
                <span>{qty > 1 ? `Order (${qty})` : 'Order'}</span>
              </>
            )}
          </a>
        ) : null}
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ */
/* Interactive Hardware Inspector Modal (Quick View)                   */
/* ------------------------------------------------------------------ */

function HardwareInspectModal({
  site,
  item,
  qty,
  onQtyChange,
  onClose,
}: {
  site: ThemeProps['site']
  item: ThemeItem | null
  qty: number
  onQtyChange: (id: string, newQty: number) => void
  onClose: () => void
}): ReactNode {
  useEffect(() => {
    if (!item) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [item, onClose])

  if (!item) return null

  const status = itemStatus(item)
  const isOutOfStock = item.availability_status === 'out_of_stock'
  const orderUrl = itemOrderHrefWithQty(site, item, qty)
  const numericPrice = typeof item.price === 'number' ? item.price : null
  const subtotal = numericPrice !== null ? (numericPrice * qty).toFixed(2) : null

  return (
    <div
      className="academy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="academy-modal-title"
      onClick={onClose}
    >
      <div className="academy-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="academy-modal__head">
          <div className="academy-modal__meta">
            <span className="academy-tech-code">ITEM SPECIFICATION</span>
            <span className="academy-chip academy-chip--tech">
              SYS-ID: {item.id.slice(-8).toUpperCase()}
            </span>
          </div>
          <button
            type="button"
            className="academy-modal__close"
            onClick={onClose}
            aria-label="Close specification modal"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Modal Body */}
        <div className="academy-modal__body">
          {/* Left: Device Imagery */}
          <div className="academy-modal__media">
            {item.image_url ? (
              <img src={item.image_url} alt={item.name} />
            ) : (
              <Placeholder label={item.name} category={item.category} tone="dark" />
            )}
            <div className="academy-modal__scangrid" aria-hidden="true" />
            <div className="academy-modal__scanline" aria-hidden="true" />
          </div>

          {/* Right: Technical Specs & Reactive Order Builder */}
          <div className="academy-modal__details">
            <div className="academy-modal__tags">
              {item.category ? (
                <span className="academy-chip academy-chip--tech">{item.category}</span>
              ) : null}
              {status ? (
                <span className={`academy-chip academy-chip--${status.tone}`}>{status.label}</span>
              ) : null}
              <span className="academy-chip academy-chip--ok">
                <ShieldCheckIcon /> 12M LOCAL WARRANTY
              </span>
            </div>

            <h3 id="academy-modal-title" className="academy-modal__title">
              {item.name}
            </h3>

            <div className="academy-modal__pricing-row">
              <span className="academy-modal__price">{money(item)}</span>
              {item.price_type === 'on_request' ? (
                <span className="academy-modal__price-sub">Custom Quote on WhatsApp</span>
              ) : (
                <span className="academy-modal__price-sub">Tax Included · Instant Dispatch</span>
              )}
            </div>

            {item.description ? (
              <div className="academy-modal__section">
                <h4 className="academy-modal__section-title">ITEM DETAILS</h4>
                <p className="academy-modal__desc">{item.description}</p>
              </div>
            ) : null}

            {/* Listing facts */}
            <div className="academy-modal__specs">
              <div className="academy-spec-item">
                <span className="academy-spec-item__label">LISTED BY</span>
                <span className="academy-spec-item__val">Verified business</span>
              </div>
              <div className="academy-spec-item">
                <span className="academy-spec-item__label">AVAILABILITY</span>
                <span className="academy-spec-item__val">Confirmed on WhatsApp</span>
              </div>
              <div className="academy-spec-item">
                <span className="academy-spec-item__label">COLLECTION</span>
                <span className="academy-spec-item__val">Pickup or delivery</span>
              </div>
              <div className="academy-spec-item">
                <span className="academy-spec-item__label">SUPPORT</span>
                <span className="academy-spec-item__val">Direct WhatsApp line</span>
              </div>
            </div>

            {/* Reactive Quantity Picker & Total */}
            {!site.voiceOnly && !isOutOfStock && subtotal !== null ? (
              <div className="academy-modal__order-config">
                <div className="academy-modal__stepper-row">
                  <span className="academy-modal__stepper-label">SELECT QUANTITY:</span>
                  <div className="academy-stepper">
                    <button
                      type="button"
                      className="academy-stepper__btn"
                      onClick={() => onQtyChange(item.id, Math.max(1, qty - 1))}
                      disabled={qty <= 1}
                    >
                      –
                    </button>
                    <span className="academy-stepper__value">{qty}</span>
                    <button
                      type="button"
                      className="academy-stepper__btn"
                      onClick={() => onQtyChange(item.id, Math.min(99, qty + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="academy-modal__subtotal-row">
                  <span>ESTIMATED ORDER TOTAL:</span>
                  <strong className="academy-modal__total-amount">${subtotal} USD</strong>
                </div>
              </div>
            ) : null}

            {/* Order Action */}
            <div className="academy-modal__actions">
              {orderUrl ? (
                <a
                  className="academy-btn academy-btn--cta academy-modal__cta"
                  href={orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {site.voiceOnly ? (
                    <>
                      <PhoneIcon />
                      <span>Call Tech Desk to Order</span>
                    </>
                  ) : (
                    <>
                      <WhatsAppIcon />
                      <span>
                        {qty > 1 ? `Order ${qty}x on WhatsApp` : 'Order on WhatsApp'}
                      </span>
                    </>
                  )}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Interactive Gallery Lightbox                                        */
/* ------------------------------------------------------------------ */

function GalleryLightbox({
  site,
  photos,
  activeIndex,
  onClose,
  onPrev,
  onNext,
}: {
  site: ThemeProps['site']
  photos: string[]
  activeIndex: number | null
  onClose: () => void
  onPrev: () => void
  onNext: () => void
}): ReactNode {
  useEffect(() => {
    if (activeIndex === null) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onPrev()
      if (e.key === 'ArrowRight') onNext()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeIndex, onClose, onPrev, onNext])

  if (activeIndex === null || !photos[activeIndex]) return null

  return (
    <div
      className="academy-modal-backdrop academy-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Gallery photo viewer"
      onClick={onClose}
    >
      <div className="academy-lightbox__inner" onClick={(e) => e.stopPropagation()}>
        <div className="academy-lightbox__bar">
          <span className="academy-tech-code">
            PHOTO TELEMETRY // [{activeIndex + 1} OF {photos.length}]
          </span>
          <button
            type="button"
            className="academy-lightbox__close"
            onClick={onClose}
            aria-label="Close viewer"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="academy-lightbox__stage">
          {photos.length > 1 ? (
            <button
              type="button"
              className="academy-lightbox__nav academy-lightbox__nav--prev"
              onClick={onPrev}
              aria-label="Previous photo"
            >
              <ArrowLeftIcon />
            </button>
          ) : null}

          <figure className="academy-lightbox__figure">
            <img
              src={photos[activeIndex]}
              alt={`${site.name} showcase capture ${activeIndex + 1}`}
            />
          </figure>

          {photos.length > 1 ? (
            <button
              type="button"
              className="academy-lightbox__nav academy-lightbox__nav--next"
              onClick={onNext}
              aria-label="Next photo"
            >
              <ArrowRightIcon />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Main Theme Component                                                */
/* ------------------------------------------------------------------ */

export default function AcademyTheme({
  site,
  orientation = 'split',
  mode = 'preview',
}: ThemeProps): ReactNode {
  const orient = orientation === 'stacked' ? 'stacked' : 'split'
  const rootRef = useRef<HTMLDivElement>(null)

  /* Dynamic screen element: pointer spotlight tracking */
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!rootRef.current) return
    const rect = rootRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    rootRef.current.style.setProperty('--academy-pointer-x', `${x.toFixed(2)}%`)
    rootRef.current.style.setProperty('--academy-pointer-y', `${y.toFixed(2)}%`)
  }, [])

  /* Reactive state: item order quantities */
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const handleQtyChange = useCallback((id: string, newQty: number) => {
    setQuantities((prev) => ({ ...prev, [id]: newQty }))
  }, [])

  /* Reactive state: hardware inspect drawer */
  const [activeInspectItem, setActiveInspectItem] = useState<ThemeItem | null>(null)

  /* Reactive state: gallery lightbox */
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null)

  /* Reactive state: gadget category and search filters */
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')

  /* Derive unique categories from site.items */
  const categories = useMemo(() => {
    const set = new Set<string>()
    site.items.forEach((item) => {
      if (item.category && item.category.trim()) {
        set.add(item.category.trim())
      }
    })
    return ['ALL', ...Array.from(set)]
  }, [site.items])

  /* Reactive filtered items */
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return site.items.filter((item) => {
      const matchCat =
        selectedCategory === 'ALL' ||
        (item.category && item.category.toLowerCase() === selectedCategory.toLowerCase())
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
      return matchCat && matchQuery
    })
  }, [site.items, selectedCategory, searchQuery])

  const orderHref = whatsappOrderHref(site)
  const openStatus = getOpenStatus(site.hours)
  const openTone = openStatus.startsWith('Open') ? 'ok' : 'off'

  /* The shell is a template: labels follow the listing's trade, so a plumber
   * never reads hardware copy. */
  const wording = siteWording(site.category, site.city)

  const catalogueLabel = wording.kind === 'food' ? 'Menu' : wording.kind === 'shop' ? 'Shop' : 'Catalogue'

  /* Section anchors */
  const nav = [
    site.items.length > 0 ? { href: '#shop', label: catalogueLabel } : null,
    site.menuServices.length > 0 ? { href: '#services', label: 'Services' } : null,
    site.gallery.length > 0 ? { href: '#gallery', label: 'Gallery' } : null,
    site.testimonials.length > 0 ? { href: '#reviews', label: 'Reviews' } : null,
    site.faq.length > 0 ? { href: '#faq', label: 'FAQ' } : null,
    site.hours && site.hours.length > 0 ? { href: '#hours', label: 'Hours' } : null,
    { href: '#contact', label: 'Contact' },
  ].filter(Boolean) as { href: string; label: string }[]

  const themeVars = {
    '--academy-head': site.fontPair.head,
    '--academy-body': site.fontPair.body,
    '--academy-accent': site.accent || '#00E5FF',
    '--academy-soft': site.accentSoftBg,
    '--academy-muted': site.accentMutedBg,
    '--academy-glow': site.accentGlow,
    '--academy-cta-ink': site.accentCtaText,
    '--academy-header-bg': site.headerBg || '#080C12',
    '--academy-header-ink': site.isHeaderDark ? '#E6EDF3' : FALLBACK_INK,
    '--academy-hero-bg': site.heroBg || '#0B0F17',
    '--academy-shop-bg': site.shopBg || '#080C12',
    '--academy-shop-ink': site.isShopDark ? '#E6EDF3' : FALLBACK_INK,
    '--academy-contact-bg': site.contactBg || '#0B0F17',
    '--academy-contact-ink': site.contactDark ? '#E6EDF3' : FALLBACK_INK,
    '--academy-contact-cta': site.contactCtaText,
  } as CSSProperties

  return (
    <div
      ref={rootRef}
      className="academy-root"
      id="top"
      data-theme="academy"
      data-mode={mode}
      style={themeVars}
      onPointerMove={handlePointerMove}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(site.jsonLd) }}
      />

      {/* ---------------------------------------------------------- */}
      {/* Dynamic Telemetry Marquee / HUD Status Bar                  */}
      {/* ---------------------------------------------------------- */}
      <div className="academy-hud-ribbon" aria-label="Store Telemetry Feed">
        <div className="academy-hud-ribbon__track">
          <span className="academy-hud-ticker-item">
            <span className="academy-led-dot academy-led-dot--live" /> STORE STATUS:{' '}
            {openStatus || 'ONLINE & DISPATCHING'}
          </span>
          <span className="academy-hud-ticker-item">⚡ VERIFIED DIRECTORY LISTING</span>
          <span className="academy-hud-ticker-item">🛡️ LOCALLY OWNED &amp; OPERATED</span>
          <span className="academy-hud-ticker-item">📦 PICKUP OR DELIVERY ARRANGED</span>
          <span className="academy-hud-ticker-item">💬 DIRECT WHATSAPP LINE</span>
          <span className="academy-hud-ticker-item">🔧 QUOTES ON REQUEST</span>
          {/* Loop duplicates for smooth infinite ticker */}
          <span className="academy-hud-ticker-item" aria-hidden="true">
            <span className="academy-led-dot academy-led-dot--live" /> STORE STATUS:{' '}
            {openStatus || 'ONLINE & DISPATCHING'}
          </span>
          <span className="academy-hud-ticker-item" aria-hidden="true">
            ⚡ VERIFIED DIRECTORY LISTING
          </span>
          <span className="academy-hud-ticker-item" aria-hidden="true">
            🛡️ LOCALLY OWNED &amp; OPERATED
          </span>
          <span className="academy-hud-ticker-item" aria-hidden="true">
            📦 PICKUP OR DELIVERY ARRANGED
          </span>
          <span className="academy-hud-ticker-item" aria-hidden="true">
            💬 DIRECT WHATSAPP LINE
          </span>
        </div>
      </div>

      {/* ---------------------------------------------------------- */}
      {/* Header                                                      */}
      {/* ---------------------------------------------------------- */}
      <header className="academy-header">
        <div className="academy-header__inner">
          <a className="academy-brand" href="#top">
            {site.logoUrl ? (
              <img className="academy-brand__logo" src={site.logoUrl} alt="" />
            ) : (
              <span className="academy-brand__monogram">
                <span className="academy-brand__mono-bracket">[</span>
                {site.initials}
                <span className="academy-brand__mono-bracket">]</span>
              </span>
            )}
            <div className="academy-brand__text">
              <span className="academy-brand__name">{site.name}</span>
              <span className="academy-brand__tag">{wording.headerTag}</span>
            </div>
            {site.verified ? <VerifiedBadge title={wording.verifiedTitle} /> : null}
          </a>

          <nav className="academy-nav" aria-label="Primary Navigation">
            {nav.map((link) => (
              <a key={link.href} href={link.href} className="academy-nav__link">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="academy-header__actions">
            {orderHref ? (
              <a
                className="academy-btn academy-btn--cta academy-header__cta"
                href={orderHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {site.voiceOnly ? (
                  <>
                    <PhoneIcon />
                    <span>Call Desk</span>
                  </>
                ) : (
                  <>
                    <WhatsAppIcon />
                    <span className="academy-header__cta-text">WhatsApp</span>
                  </>
                )}
              </a>
            ) : null}
          </div>
        </div>
      </header>

      {/* ---------------------------------------------------------- */}
      {/* Hero (Hardware Showcase Stage)                              */}
      {/* ---------------------------------------------------------- */}
      {site.sections.hero ? (
      <section
        className={`academy-hero${site.isHeroDark ? ' academy-hero--dark' : ''}${
          site.heroShade ? ' academy-hero--shade' : ''
        }${orient === 'stacked' ? ' academy-hero--stacked' : ''}`}
      >
        <div className="academy-hero__ambient" aria-hidden="true" />
        <div className="academy-hero__inner">
          <div className="academy-hero__content">
            <div className="academy-hero__meta">
              <span className="academy-hero__meta-signal" aria-hidden="true" />
              <span className="academy-hero__meta-category">
                {site.category || 'LOCAL BUSINESS'}
              </span>
              {site.city ? (
                <>
                  <span className="academy-hero__meta-sep" aria-hidden="true">
                    /
                  </span>
                  <span className="academy-hero__meta-city">{site.city}</span>
                </>
              ) : null}
            </div>

            {site.heroNameKeep !== false ? (
              <h1 className="academy-hero__title" style={sectionTextStyle(site.textStyles, 'hero')}>
                {site.name}
                {site.verified ? <VerifiedBadge title={wording.verifiedTitle} /> : null}
              </h1>
            ) : null}

            {site.tagline ? <p className="academy-hero__lede" style={sectionTextStyle(site.textStyles, 'tagline')}>{site.tagline}</p> : null}

            {site.reviewCount > 0 ? (
              <div className="academy-hero__rating">
                <StarRating value={site.rating} />
                <span className="academy-hero__rating-text">
                  <strong>{site.rating.toFixed(1)}</strong> / 5.0 ({site.reviewCount} Verified
                  Reviews)
                </span>
              </div>
            ) : null}

            <div className="academy-hero__actions">
              {site.items.length > 0 ? (
                <a className="academy-btn academy-btn--cta" href="#shop">
                  <BoltIcon />
                  <span>{wording.kind === 'food' ? 'Browse the Menu' : wording.kind === 'shop' ? 'Browse the Shop' : 'View the Catalogue'}</span>
                </a>
              ) : null}
              {orderHref ? (
                <a
                  className="academy-btn academy-btn--soft"
                  href={orderHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {site.voiceOnly ? (
                    <>
                      <PhoneIcon />
                      <span>Call Tech Desk</span>
                    </>
                  ) : (
                    <>
                      <WhatsAppIcon />
                      <span>Chat on WhatsApp</span>
                    </>
                  )}
                </a>
              ) : null}
            </div>

            {/* Quick Guarantees Strip */}
            <div className="academy-hero__guarantees">
              <div className="academy-guarantee-pill">
                <ShieldCheckIcon />
                <span>Verified listing</span>
              </div>
              <div className="academy-guarantee-pill">
                <BoltIcon />
                <span>Fast WhatsApp reply</span>
              </div>
              <div className="academy-guarantee-pill">
                <ChipIcon />
                <span>Local business</span>
              </div>
            </div>
          </div>

          {/* Hero Media: High-Tech Stage Card */}
          <div className={`academy-hero__stage${site.coverImage ? '' : ' academy-hero__stage--bare'}`}>
            <span className="academy-crosshair academy-crosshair--tl" aria-hidden="true" />
            <span className="academy-crosshair academy-crosshair--tr" aria-hidden="true" />
            <span className="academy-crosshair academy-crosshair--bl" aria-hidden="true" />
            <span className="academy-crosshair academy-crosshair--br" aria-hidden="true" />

            <div className="academy-hero__media">
              {site.coverImage ? (
                <>
                  <img src={site.coverImage} alt={site.name} loading="eager" />
                  <div className="academy-hero__wash" style={washStyle(site)} aria-hidden="true" />
                  <div className="academy-hero__scanline" aria-hidden="true" />
                </>
              ) : (
                <Placeholder label={site.name} category={site.category} tone="dark" />
              )}
            </div>

            {/* Interactive Floating HUD Badge */}
            <div className="academy-hero__hud-tag">
              <span className="academy-hud-tag__icon">
                <ChipIcon />
              </span>
              <div className="academy-hud-tag__info">
                <span className="academy-hud-tag__label">VERIFIED BUSINESS</span>
                <span className="academy-hud-tag__sub">{wording.tradeUpper || 'LOCAL LISTING'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      ) : null}

      {site.scrollShow !== false && site.scrollWords ? (
        <div className="academy-ticker" aria-hidden="true">
          <div className="academy-ticker__track">
            {[0, 1].map((i) => (
              <span className="academy-ticker__item" key={i}>
                {site.scrollWords} <span className="academy-ticker__dot">•</span>{' '}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {site.enrollShow !== false && site.enrollWords ? (
        <a
          className={`academy-enroll-banner${site.enrollOutline ? ' academy-enroll-banner--outline' : ''}`}
          href={site.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            backgroundColor: site.enrollColor || undefined,
            ...(site.enrollOutline ? { borderColor: site.enrollOutline, color: site.enrollOutline } : {}),
          }}
        >
          {site.enrollWords}
        </a>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Stats Section (Telemetry Modules)                           */}
      {/* ---------------------------------------------------------- */}
      {site.sections.stats && site.stats.length > 0 ? (
        <section className="academy-section academy-section--stats">
          <div className="academy-stats">
            {site.stats.map((stat) => (
              <div className="academy-stat" key={stat.label}>
                <span className="academy-crosshair academy-crosshair--tl" aria-hidden="true" />
                <span className="academy-crosshair academy-crosshair--tr" aria-hidden="true" />
                <span className="academy-stat__value">{stat.value}</span>
                <span className="academy-stat__label">{stat.label}</span>
                <span className="academy-stat__indicator" aria-hidden="true" />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Shop Section (The Gadget Showcase Console)                  */}
      {/* ---------------------------------------------------------- */}
      {site.sections.shop && site.items.length > 0 ? (
        <section
          id="shop"
          className={`academy-section academy-section--shop${
            site.isShopDark ? ' academy-shop--dark' : ''
          }`}
        >
          <div className="academy-shop-header-row">
            <SectionHead
              eyebrow={wording.catalogueEyebrow}
              code="SYS.INVENTORY"
              title={wording.catalogueTitle}
              lede={wording.catalogueLede}
            />

            {/* Reactive Filter & Search Console */}
            <div className="academy-filter-console">
              {/* Search Bar */}
              <div className="academy-search-box">
                <SearchIcon />
                <input
                  type="text"
                  className="academy-search-input"
                  placeholder={wording.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Filter the catalogue by keyword"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    className="academy-search-clear"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search query"
                  >
                    <CloseIcon />
                  </button>
                ) : null}
              </div>

              {/* Category Pills */}
              {categories.length > 1 ? (
                <div className="academy-category-pills" role="tablist" aria-label="Category filter">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={selectedCategory === cat}
                      className={`academy-cat-btn ${
                        selectedCategory === cat ? 'academy-cat-btn--active' : ''
                      }`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      {cat}
                      {cat === 'ALL' ? (
                        <span className="academy-cat-btn__count">{site.items.length}</span>
                      ) : (
                        <span className="academy-cat-btn__count">
                          {site.items.filter((i) => i.category === cat).length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Results Telemetry Counter */}
          <div className="academy-results-bar">
            <span className="academy-results-text">
              SHOWING <strong>{filteredItems.length}</strong> OF {site.items.length} ITEMS
            </span>
            {searchQuery || selectedCategory !== 'ALL' ? (
              <button
                type="button"
                className="academy-reset-filter-btn"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('ALL')
                }}
              >
                Reset Filters
              </button>
            ) : null}
          </div>

          {/* Product Grid */}
          {filteredItems.length > 0 ? (
            <div className="academy-shop">
              {filteredItems.map((item) => (
                <GadgetCard
                  key={item.id}
                  site={site}
                  item={item}
                  qty={quantities[item.id] || 1}
                  onQtyChange={handleQtyChange}
                  onInspect={setActiveInspectItem}
                />
              ))}
            </div>
          ) : (
            <div className="academy-empty-filter">
              <ChipIcon />
              <h3>Nothing Matches That Search</h3>
              <p>Try resetting the search query or selecting a different category.</p>
              <button
                type="button"
                className="academy-btn academy-btn--cta"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory('ALL')
                }}
              >
                Clear All Filters
              </button>
            </div>
          )}

          {site.profileHref ? (
            <div className="academy-shop__more">
              <a className="academy-btn academy-btn--soft" href={site.profileHref}>
                View Complete Catalog ({site.items.length} items)
              </a>
            </div>
          ) : null}
        </section>
      ) : site.sections.shop ? (
        <section id="shop" className="academy-section academy-section--shop">
          <SectionHead
            eyebrow={wording.catalogueEyebrow}
            code="OFFLINE"
            title={wording.catalogueTitle}
            lede={wording.emptyShopLede}
          />
          <div className="academy-empty-card">
            <p>Call or message our desk with what you need and we will quote it.</p>
            {orderHref ? (
              <a className="academy-btn academy-btn--cta" href={orderHref}>
                {site.voiceOnly ? 'Call Tech Desk' : 'Inquire on WhatsApp'}
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Services Section (Tech Lab & Support Capabilities)          */}
      {/* ---------------------------------------------------------- */}
      {site.sections.services && site.menuServices.length > 0 ? (
        <section id="services" className="academy-section">
          <SectionHead
            eyebrow="CAPABILITIES"
            code="LAB.SERVICES"
            title={`Services by ${site.name}`}
            lede={wording.servicesLede}
            textStyle={sectionTextStyle(site.textStyles, 'services')}
          />
          <ul className="academy-services">
            {site.menuServices.map((service, index) => (
              <li className="academy-service" key={service}>
                <span className="academy-crosshair academy-crosshair--tl" aria-hidden="true" />
                <span className="academy-crosshair academy-crosshair--tr" aria-hidden="true" />
                <span className="academy-service__num">0{index + 1}</span>
                <div className="academy-service__content">
                  <h3 className="academy-service__title" style={sectionTextStyle(site.textStyles, 'services')}>{service}</h3>
                  <span className="academy-service__status">
                    <span className="academy-led-dot" /> ACTIVE SERVICE
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Gallery Section (Interactive Hardware Lightbox)             */}
      {/* ---------------------------------------------------------- */}
      {site.sections.gallery && site.gallery.length > 0 ? (
        <section id="gallery" className="academy-section">
          <SectionHead
            eyebrow="GALLERY"
            code="MEDIA.TELEMETRY"
            title={wording.galleryTitle}
            lede={wording.galleryLede}
          />
          <div className="academy-gallery">
            {site.gallery.map((photo, index) => (
              <figure
                className="academy-gallery__frame"
                key={photo}
                onClick={() => setActivePhotoIndex(index)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setActivePhotoIndex(index)
                  }
                }}
                title={`Inspect photo ${index + 1}`}
              >
                <img src={photo} alt={`${site.name} photo ${index + 1}`} loading="lazy" />
                <div className="academy-gallery__overlay">
                  <span className="academy-tech-code">FRAME 0{index + 1} // VIEW</span>
                </div>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Reviews Section (Verified Customer Feedback)                */}
      {/* ---------------------------------------------------------- */}
      {site.sections.reviews && site.testimonials.length > 0 ? (
        <section id="reviews" className="academy-section">
          <SectionHead
            eyebrow="COMMUNITY"
            code="REVIEWS.FEED"
            title={wording.reviewsTitle}
            lede={wording.reviewsLede}
          />
          <div className="academy-reviews">
            {site.testimonials.map((review) => (
              <blockquote className="academy-review" key={`${review.name}-${review.created_at}`}>
                <span className="academy-crosshair academy-crosshair--tl" aria-hidden="true" />
                <span className="academy-crosshair academy-crosshair--tr" aria-hidden="true" />
                <div className="academy-review__head">
                  <StarRating value={review.rating} />
                  <span className="academy-chip academy-chip--ok">VERIFIED BUYER</span>
                </div>
                <p className="academy-review__comment">“{review.comment}”</p>
                <footer className="academy-review__foot">
                  <span className="academy-review__name">{review.name}</span>
                  <span className="academy-review__date">{formatTimestamp(review.created_at)}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* FAQ Section (Interactive Hardware Questions)               */}
      {/* ---------------------------------------------------------- */}
      {site.sections.faq && site.faq.length > 0 ? (
        <section id="faq" className="academy-section">
          <SectionHead
            eyebrow="DOCUMENTATION"
            code="TECH.FAQ"
            title="Frequently Asked Questions"
            lede={wording.faqLede}
            textStyle={sectionTextStyle(site.textStyles, 'faq')}
          />
          <div className="academy-faq">
            {site.faq.map((entry) => (
              <details className="academy-faq__entry" key={entry.q}>
                <summary>
                  <span className="academy-faq__question" style={sectionTextStyle(site.textStyles, 'faq')}>{entry.q}</span>
                  <span className="academy-faq__toggle" aria-hidden="true">
                    <ChevronDownIcon />
                  </span>
                </summary>
                <div className="academy-faq__content">
                  <p style={sectionTextStyle(site.textStyles, 'faq')}>{entry.a}</p>
                </div>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Hours Section (Operating Status)                            */}
      {/* ---------------------------------------------------------- */}
      {site.sections.hours && site.hours && site.hours.length > 0 ? (
        <section id="hours" className="academy-section">
          <SectionHead
            eyebrow="AVAILABILITY"
            code="STORE.TIMINGS"
            title="Operating & Dispatch Schedule"
            lede="Orders placed after operating hours are confirmed first thing next morning."
            textStyle={sectionTextStyle(site.textStyles, 'hours')}
          />
          <div className="academy-hours">
            <div className="academy-hours__status-row">
              <span className={`academy-chip academy-chip--${openTone}`}>
                <span className={`academy-led-dot academy-led-dot--${openTone}`} />
                {openStatus || 'Store Schedule'}
              </span>
              <span className="academy-tech-code">TIMEZONE: AFRICA/HARARE</span>
            </div>
            <ul className="academy-hours__list">
              {site.hours.map((entry) => (
                <li className="academy-hours__row" key={entry.day}>
                  <span className="academy-hours__day">{entry.day}</span>
                  <span className="academy-hours__time">
                    {entry.open && entry.close ? `${entry.open} – ${entry.close}` : 'Closed'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Contact Section (Command Console)                           */}
      {/* ---------------------------------------------------------- */}
      {site.sections.contact ? (
      <section
        id="contact"
        className={`academy-section academy-section--contact${
          site.contactDark ? ' academy-contact--dark' : ''
        }`}
      >
        <SectionHead
          eyebrow="COMMUNICATIONS"
          code="DIRECT.DESK"
          title={`Connect with ${site.name}`}
          lede={wording.contactLede}
          textStyle={sectionTextStyle(site.textStyles, 'contact')}
        />
        <div className="academy-contact__card">
          <span className="academy-crosshair academy-crosshair--tl" aria-hidden="true" />
          <span className="academy-crosshair academy-crosshair--tr" aria-hidden="true" />
          <span className="academy-crosshair academy-crosshair--bl" aria-hidden="true" />
          <span className="academy-crosshair academy-crosshair--br" aria-hidden="true" />

          <ul className="academy-contact__rows">
            {!site.voiceOnly && site.orderDigits ? (
              <li className="academy-contact__row academy-contact__row--highlight">
                <span className="academy-contact__label">
                  <WhatsAppIcon /> Direct WhatsApp
                </span>
                <a
                  className="academy-contact__value"
                  href={site.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  +{site.orderDigits}
                </a>
              </li>
            ) : null}

            {site.voicePhone || site.phoneClean ? (
              <li className="academy-contact__row">
                <span className="academy-contact__label">
                  <PhoneIcon /> Tech Hotline
                </span>
                <a
                  className="academy-contact__value"
                  href={`tel:${site.voicePhone || site.phoneClean}`}
                >
                  {site.voicePhone || site.phoneClean}
                </a>
              </li>
            ) : null}

            {site.email ? (
              <li className="academy-contact__row">
                <span className="academy-contact__label">Email</span>
                <a className="academy-contact__value" href={`mailto:${site.email}`}>
                  {site.email}
                </a>
              </li>
            ) : null}

            {site.showLocation && site.address ? (
              <li className="academy-contact__row">
                <span className="academy-contact__label">Location</span>
                <a
                  className="academy-contact__value"
                  href={site.mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {site.address}
                </a>
                <a
                  className="academy-contact__action"
                  href={site.mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open in Maps →
                </a>
              </li>
            ) : null}

            {site.website ? (
              <li className="academy-contact__row">
                <span className="academy-contact__label">Website</span>
                {safeUrl(site.website) ? (
                  <a
                    className="academy-contact__value"
                    href={safeUrl(site.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {site.website}
                  </a>
                ) : (
                  <span className="academy-contact__value">{site.website}</span>
                )}
              </li>
            ) : null}
          </ul>

          {site.socialLinks.length > 0 ? (
            <div className="academy-contact__socials">
              <span className="academy-tech-code">CHANNELS:</span>
              <div className="academy-social-cluster">
                {site.socialLinks.map((link) => (
                  <a
                    key={link.key}
                    className="academy-social"
                    href={socialHref(link.key, link.url)}
                    aria-label={SOCIAL_LABELS[link.key] ?? link.key}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d={SOCIAL_ICONS[link.key] ?? SOCIAL_ICONS.twitter}
                        fill="currentColor"
                      />
                    </svg>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Footer                                                      */}
      {/* ---------------------------------------------------------- */}
      {site.sections.footer ? (
      <footer className="academy-footer">
        <div className="academy-footer__inner">
          <div className="academy-footer__brand">
            <span className="academy-footer__name">{site.name}</span>
            <span className="academy-footer__meta">
              {[site.category, site.city].filter(Boolean).join(' · ')} // WA DIRECTORY
            </span>
          </div>

          <nav className="academy-footer__nav" aria-label="Footer Navigation">
            {nav.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="academy-footer__legal">
            <span>
              © {new Date().getFullYear()} {site.name}. Verified on WA Directory.
            </span>
            <span className="academy-footer__badge">POWERED BY WA.DIRECTORY</span>
          </div>
        </div>
      </footer>
      ) : null}

      {/* ---------------------------------------------------------- */}
      {/* Interactive Modal: Quick Hardware Spec Inspector            */}
      {/* ---------------------------------------------------------- */}
      <HardwareInspectModal
        site={site}
        item={activeInspectItem}
        qty={activeInspectItem ? quantities[activeInspectItem.id] || 1 : 1}
        onQtyChange={handleQtyChange}
        onClose={() => setActiveInspectItem(null)}
      />

      {/* ---------------------------------------------------------- */}
      {/* Interactive Modal: Gallery Lightbox                         */}
      {/* ---------------------------------------------------------- */}
      <GalleryLightbox
        site={site}
        photos={site.gallery}
        activeIndex={activePhotoIndex}
        onClose={() => setActivePhotoIndex(null)}
        onPrev={() =>
          setActivePhotoIndex((prev) =>
            prev === null ? null : (prev - 1 + site.gallery.length) % site.gallery.length,
          )
        }
        onNext={() =>
          setActivePhotoIndex((prev) =>
            prev === null ? null : (prev + 1) % site.gallery.length,
          )
        }
      />
    </div>
  )
}
