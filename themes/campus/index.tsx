'use client'

/* ------------------------------------------------------------------ */
/* Campus — Training Provider & Tutoring Centre Website                */
/*                                                                     */
/* Warm cream header, terracotta editorial hero, rounded campus         */
/* gallery and orange enrolment accents. Scoped under .campus-root.     */
/* ------------------------------------------------------------------ */

import { useState, type CSSProperties, type ReactNode } from 'react'
import './theme.css'
import { sectionTextStyle, sectionTextHidden } from '@/themes/section-style'
import {
  SOCIAL_ICONS,
  SOCIAL_LABELS,
  StarRating,
  formatTimestamp,
  getOpenStatus,
  money,
  safeUrl,
  socialHref,
  whatsappOrderHref,
} from './lib'
import type { ThemeProps } from './types'

function CampusMark(): ReactNode {
  return (
    <svg className="campus-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9 20.5c0-4.4 3.1-8 7-8s7 3.6 7 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 8.5v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="7" r="1.4" fill="currentColor" />
    </svg>
  )
}

function PhoneIcon(): ReactNode {
  return (
    <svg className="campus-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3 4a1 1 0 0 1 1-1h3.2a1 1 0 0 1 1 .75l.8 3.2a1 1 0 0 1-.25.95l-1.8 1.8a12.8 12.8 0 0 0 5.2 5.2l1.8-1.8a1 1 0 0 1 .95-.25l3.2.8a1 1 0 0 1 .75 1V16a1 1 0 0 1-1 1A14 14 0 0 1 3 4z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function WhatsAppIcon(): ReactNode {
  return (
    <svg className="campus-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.898 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  )
}

function ArrowIcon(): ReactNode {
  return (
    <svg className="campus-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10h12M11 5l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChevronIcon(): ReactNode {
  return (
    <svg className="campus-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5 7.5l5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SectionHead({
  eyebrow,
  title,
  lede,
  textStyle,
}: {
  eyebrow?: string
  title: string
  lede?: string
  textStyle?: CSSProperties
}): ReactNode {
  return (
    <div className="campus-section__head">
      {eyebrow ? <span className="campus-eyebrow">{eyebrow}</span> : null}
      <h2 className="campus-section__title" style={textStyle}>{title}</h2>
      {lede ? <p className="campus-section__lede">{lede}</p> : null}
    </div>
  )
}

export default function CampusTheme({ site }: ThemeProps): ReactNode {
  const [activePhoto, setActivePhoto] = useState<number | null>(null)
  const accent = site.theme.accent || '#E8722C'
  const headerBg = site.theme.header || '#FBF4E6'
  const heroBg = site.theme.hero || '#A4482A'
  const orderHref = whatsappOrderHref(site)
  const openStatus = getOpenStatus(site.hours)
  const heroTextHidden = sectionTextHidden(site.textStyles, 'hero')
  const taglineHidden = sectionTextHidden(site.textStyles, 'tagline')
  const servicesHidden = sectionTextHidden(site.textStyles, 'services')
  const contactHidden = sectionTextHidden(site.textStyles, 'contact')
  const faqHidden = sectionTextHidden(site.textStyles, 'faq')
  const hoursHidden = sectionTextHidden(site.textStyles, 'hours')

  const services = site.menuServices || []
  const programmes = site.items || []
  const nav = [
    site.sections.services && services.length ? { href: '#services', label: 'Programmes' } : null,
    site.sections.shop && programmes.length ? { href: '#shop', label: 'Courses' } : null,
    site.sections.gallery && site.gallery.length ? { href: '#gallery', label: 'Campus' } : null,
    site.sections.reviews && site.testimonials.length ? { href: '#reviews', label: 'Stories' } : null,
    site.sections.faq && site.faq.length ? { href: '#faq', label: 'FAQ' } : null,
    site.sections.contact ? { href: '#contact', label: 'Contact' } : null,
  ].filter(Boolean) as { href: string; label: string }[]

  const themeVars = {
    '--campus-accent': accent,
    '--campus-header-bg': headerBg,
    '--campus-hero-bg': heroBg,
    '--campus-head': 'Georgia, "Times New Roman", Times, serif',
    '--campus-body': site.fontPair.body,
    '--campus-contact-bg': site.contactBg || '#A4482A',
    '--campus-contact-ink': site.contactDark ? '#FFF8EC' : '#33241C',
  } as CSSProperties

  return (
    <div className="campus-root" id="top" data-theme="campus" style={themeVars}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(site.jsonLd) }} />

      <header className="campus-header">
        <div className="campus-header__inner">
          <a className="campus-brand" href="#top">
            {site.logoUrl ? (
              <img className="campus-brand__logo" src={site.logoUrl} alt="" />
            ) : (
              <span className="campus-brand__mark"><CampusMark /></span>
            )}
            <span className="campus-brand__text">
              <span className="campus-brand__name">{site.name}</span>
              <span className="campus-brand__tag">{site.category || 'Training & Tutoring'}</span>
            </span>
          </a>

          <nav className="campus-nav" aria-label="Primary navigation">
            {nav.map(link => (
              <a key={link.href} href={link.href} className="campus-nav__link">{link.label}</a>
            ))}
          </nav>

          {orderHref ? (
            <a className="campus-btn campus-btn--cta campus-header__cta" href={orderHref} target="_blank" rel="noopener noreferrer">
              {site.voiceOnly ? <PhoneIcon /> : <WhatsAppIcon />}
              <span>Enrolment</span>
            </a>
          ) : null}
        </div>
      </header>

      {site.sections.hero ? (
        <section className={`campus-hero${site.coverImage ? ' campus-hero--with-media' : ''}`}>
          <div className="campus-hero__inner">
            <div className="campus-hero__content">
              <span className="campus-hero__eyebrow">LEARN WITH {site.name.toUpperCase()}</span>
              {!heroTextHidden && site.heroNameKeep !== false ? (
                <h1 className="campus-hero__title" style={sectionTextStyle(site.textStyles, 'hero')}>
                  {site.name}
                  {site.verified ? <span className="campus-verified">Verified</span> : null}
                </h1>
              ) : null}
              {!taglineHidden && site.tagline ? (
                <p className="campus-hero__lede" style={sectionTextStyle(site.textStyles, 'tagline')}>{site.tagline}</p>
              ) : null}
              {!taglineHidden && site.hero && site.hero !== site.tagline ? (
                <p className="campus-hero__copy">{site.hero}</p>
              ) : null}

              <div className="campus-hero__actions">
                {orderHref ? (
                  <a className="campus-btn campus-btn--cta" href={orderHref} target="_blank" rel="noopener noreferrer">
                    {site.voiceOnly ? <PhoneIcon /> : <WhatsAppIcon />}
                    <span>{site.enrollWords || 'Enrolment form'}</span>
                  </a>
                ) : null}
                {site.sections.services && services.length ? (
                  <a className="campus-btn campus-btn--ghost" href="#services">View programmes <ArrowIcon /></a>
                ) : null}
              </div>

              <div className="campus-hero__meta">
                {site.city ? <span>{site.city}</span> : null}
                {openStatus ? <><span className="campus-dot" />{openStatus}</> : null}
                {site.reviewCount > 0 ? (
                  <>
                    <span className="campus-dot" />
                    <StarRating value={site.rating} />
                    <span>{site.rating.toFixed(1)} ({site.reviewCount} reviews)</span>
                  </>
                ) : null}
              </div>
            </div>

            {site.coverImage ? (
              <div className="campus-hero__media">
                <img src={site.coverImage} alt={`${site.name} campus`} />
                <span className="campus-hero__stamp">Est. {Math.max(1, site.yearsOn)} yrs</span>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {site.enrollShow !== false && site.enrollWords ? (
        <a
          className={`campus-enroll${site.enrollOutline ? ' campus-enroll--outline' : ''}`}
          href={orderHref || '#contact'}
          target={orderHref ? '_blank' : undefined}
          rel={orderHref ? 'noopener noreferrer' : undefined}
          style={{
            backgroundColor: site.enrollColor || accent,
            ...(site.enrollOutline ? { borderColor: site.enrollOutline, color: site.enrollOutline } : {}),
          }}
        >
          <span>{site.enrollWords}</span>
          <ArrowIcon />
        </a>
      ) : null}

      {site.sections.gallery && site.gallery.length > 0 ? (
        <section id="gallery" className="campus-gallery-band">
          <div className="campus-gallery">
            {site.gallery.slice(0, 4).map((photo, index) => (
              <button
                type="button"
                className="campus-gallery__frame"
                key={photo}
                onClick={() => setActivePhoto(index)}
                aria-label={`Open campus photo ${index + 1}`}
              >
                <img src={photo} alt={`${site.name} campus ${index + 1}`} loading="lazy" />
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {site.sections.stats && site.stats.length > 0 ? (
        <section className="campus-stats-band" aria-label="Centre facts">
          <div className="campus-stats">
            {site.stats.map(stat => (
              <div className="campus-stat" key={stat.label}>
                <span className="campus-stat__value">{stat.value}</span>
                <span className="campus-stat__label">{stat.label}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {site.sections.services && services.length > 0 ? (
        <section id="services" className="campus-section">
          {!servicesHidden ? (
            <SectionHead
              eyebrow="HOW WE TEACH"
              title="Programmes built around you"
              lede={`Practical, personal learning in a calm and welcoming space at ${site.name}.`}
              textStyle={sectionTextStyle(site.textStyles, 'services')}
            />
          ) : null}
          <div className="campus-services">
            {services.map((service, index) => (
              <article className="campus-service" key={service}>
                <span className="campus-service__num">{String(index + 1).padStart(2, '0')}</span>
                {!servicesHidden ? (
                  <div className="campus-service__body" style={sectionTextStyle(site.textStyles, 'services')}>
                    <h3>{service}</h3>
                    <p>Small groups, patient tutors and a plan that fits each learner.</p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {site.sections.shop && programmes.length > 0 ? (
        <section id="shop" className="campus-section campus-section--cream">
          <SectionHead
            eyebrow="COURSES & MATERIALS"
            title="Ready when you are"
            lede="Browse available courses and resources, then message us to book a place."
          />
          <div className="campus-courses">
            {programmes.map(item => (
              <article className="campus-course" key={item.id}>
                <div className="campus-course__media">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name} loading="lazy" />
                  ) : (
                    <span className="campus-course__fallback"><CampusMark /></span>
                  )}
                </div>
                <div className="campus-course__body">
                  {item.category ? <span className="campus-course__tag">{item.category}</span> : null}
                  <h3>{item.name}</h3>
                  {item.description ? <p>{item.description}</p> : null}
                  <div className="campus-course__foot">
                    <strong>{money(item)}</strong>
                    <a
                      className="campus-text-link"
                      href={orderHref || site.profileHref}
                      target={orderHref ? '_blank' : undefined}
                      rel={orderHref ? 'noopener noreferrer' : undefined}
                    >
                      Enquire <ArrowIcon />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {site.sections.reviews && site.testimonials.length > 0 ? (
        <section id="reviews" className="campus-section">
          <SectionHead eyebrow="STORIES" title="Words from our learners" lede="Real experiences from people who learn with us." />
          <div className="campus-reviews">
            {site.testimonials.map(review => (
              <blockquote className="campus-review" key={`${review.name}-${review.created_at}`}>
                <StarRating value={review.rating} />
                <p>“{review.comment}”</p>
                <footer>
                  <strong>{review.name}</strong>
                  <span>{formatTimestamp(review.created_at)}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      ) : null}

      {site.sections.faq && site.faq.length > 0 ? (
        <section id="faq" className="campus-section campus-section--cream">
          <SectionHead
            eyebrow="GOOD TO KNOW"
            title="Frequently asked questions"
            textStyle={sectionTextStyle(site.textStyles, 'faq')}
          />
          <div className="campus-faq">
            {site.faq.map(entry => (
              <details className="campus-faq__item" key={entry.q}>
                <summary>
                  {!faqHidden ? <span style={sectionTextStyle(site.textStyles, 'faq')}>{entry.q}</span> : <span />}
                  <ChevronIcon />
                </summary>
                {!faqHidden ? <p style={sectionTextStyle(site.textStyles, 'faq')}>{entry.a}</p> : null}
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {site.sections.hours && site.hours && site.hours.length > 0 ? (
        <section id="hours" className="campus-section">
          <div className="campus-hours">
            <div className="campus-hours__intro">
              <span className="campus-eyebrow">OPENING HOURS</span>
              {!hoursHidden ? <h2 style={sectionTextStyle(site.textStyles, 'hours')}>Come by for a visit</h2> : null}
              {!hoursHidden && openStatus ? <span className="campus-status"><span className="campus-dot" />{openStatus}</span> : null}
            </div>
            {!hoursHidden ? (
              <div className="campus-hours__list" style={sectionTextStyle(site.textStyles, 'hours')}>
                {site.hours.map(row => (
                  <div className="campus-hours__row" key={row.day}>
                    <span>{row.day}</span>
                    <span>{row.open && row.close ? `${row.open} – ${row.close}` : 'Closed'}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {site.sections.contact ? (
        <section id="contact" className="campus-section campus-section--contact">
          <div className="campus-contact">
            {!contactHidden ? (
              <>
                <div className="campus-contact__copy">
                  <span className="campus-eyebrow">START A CONVERSATION</span>
                  <h2 style={sectionTextStyle(site.textStyles, 'contact')}>Let’s find the right programme for you.</h2>
                  <p>Tell us what you want to learn and we’ll help you choose the next step.</p>
                  <div className="campus-contact__actions">
                    {orderHref ? (
                      <a className="campus-btn campus-btn--cta" href={orderHref} target="_blank" rel="noopener noreferrer">
                        {site.voiceOnly ? <PhoneIcon /> : <WhatsAppIcon />}
                        <span>{site.voiceOnly ? 'Call the centre' : 'Message the centre'}</span>
                      </a>
                    ) : null}
                    {site.email ? <a className="campus-btn campus-btn--ghost" href={`mailto:${site.email}`}>Email us</a> : null}
                  </div>
                </div>
                <div className="campus-contact__details" style={sectionTextStyle(site.textStyles, 'contact')}>
                  {site.address ? <p><span>Address</span>{site.address}{site.city ? `, ${site.city}` : ''}</p> : null}
                  {site.phoneClean ? <p><span>Phone</span>{site.phoneClean}</p> : null}
                  {site.email ? <p><span>Email</span>{site.email}</p> : null}
                  {site.mapsHref ? <a href={site.mapsHref} target="_blank" rel="noopener noreferrer">Get directions <ArrowIcon /></a> : null}
                </div>
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      {site.sections.footer ? (
        <footer className="campus-footer">
          <div className="campus-footer__inner">
            <div>
              <span className="campus-footer__name">{site.name}</span>
              <p>{site.tagline}</p>
            </div>
            <div className="campus-footer__links">
              {nav.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}
            </div>
            <div className="campus-footer__socials">
              {site.socialLinks.map(link => {
                const href = socialHref(link.key, link.url)
                const path = SOCIAL_ICONS[link.key]
                if (!href || !path) return null
                return (
                  <a key={link.key} href={href} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_LABELS[link.key] || link.key}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="currentColor" /></svg>
                  </a>
                )
              })}
              {safeUrl(site.website || '') ? <a href={safeUrl(site.website || '')} target="_blank" rel="noopener noreferrer">Website</a> : null}
            </div>
          </div>
          <div className="campus-footer__base">
            <span>© {new Date().getFullYear()} {site.name}</span>
            <a href={site.profileHref}>View directory listing</a>
          </div>
        </footer>
      ) : null}

      {activePhoto !== null && site.gallery[activePhoto] ? (
        <div className="campus-lightbox" role="dialog" aria-modal="true" aria-label="Campus photo" onClick={() => setActivePhoto(null)}>
          <button type="button" className="campus-lightbox__close" onClick={() => setActivePhoto(null)} aria-label="Close photo">×</button>
          <img src={site.gallery[activePhoto]} alt={`${site.name} campus ${activePhoto + 1}`} onClick={event => event.stopPropagation()} />
        </div>
      ) : null}
    </div>
  )
}
