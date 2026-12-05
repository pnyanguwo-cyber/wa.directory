import { AfricaMap } from '@/components/marketing/africa-map'
import { MARKETS } from '@/components/marketing/markets'
import { Reveal } from '@/components/marketing/reveal'

const POINTS = [
  {
    title: 'Free business website',
    copy: 'Your own page, live in minutes',
  },
  {
    title: 'Free online shop',
    copy: 'Products and prices in chat',
  },
  {
    title: 'Free themed QR codes',
    copy: 'Scan to chat, print ready',
  },
  {
    title: 'Free business analytics',
    copy: 'See what buyers open',
  },
]

const STEPS = [
  {
    src: '/phones/Untitled design (33).png',
    label: 'Send register to +263 716 150 206',
  },
  {
    src: '/phones/Untitled design (32).png',
    label: 'Search in plain words',
  },
  {
    src: '/phones/Untitled design (37).png',
    label: 'Get a free website connected to WhatsApp',
  },
]

const REGISTER = 'https://wa.me/263716150206?text=REGISTER'

export default function MarketingPage() {
  return (
    <div className="mkt">
      <div className="mkt-bg" aria-hidden="true">
        <div className="mkt-bg-track">
          {[
            '/phones/Untitled design (32).png',
            '/phones/Untitled design (33).png',
            '/phones/Untitled design (37).png',
            '/phones/Untitled design (32).png',
            '/phones/Untitled design (33).png',
            '/phones/Untitled design (37).png',
          ].map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} className="mkt-bg-phone" src={src} alt="" />
          ))}
        </div>
        <div className="mkt-bg-tint" />
      </div>
      <header className="mkt-nav">
        <div className="mkt-nav-inner">
          <a className="mkt-brand" href="/">
            <img src="/logo-square.png" alt="" width={24} height={24} />
            <span>WA.Directory</span>
          </a>
          <nav className="mkt-nav-links">
            <a href="#why">Why free</a>
            <a href="#how">How it works</a>
            <a href="#markets">Markets</a>
          </nav>
          <a
            className="mkt-nav-cta"
            href={REGISTER}
            target="_blank"
            rel="noopener"
          >
            Get listed
          </a>
        </div>
      </header>

      <section className="mkt-hero">
        <div className="mkt-shell">
          <p className="mkt-eyebrow">Live in Zimbabwe</p>
          <h1 className="mkt-h1">Every Zimbabwe business, one chat away.</h1>
          <p className="mkt-lede">
            WA.Directory lists verified local shops and services, then puts you
            straight through to the owner on WhatsApp.
          </p>
          <div className="mkt-actions">
            <a
              className="mkt-pill"
              href={REGISTER}
              target="_blank"
              rel="noopener"
            >
              Register your business
            </a>
            <a
              className="mkt-textlink"
              href="https://wadirectory.co.zw"
              target="_blank"
              rel="noopener"
            >
              Browse the directory
              <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M3.5 8.5L8.5 3.5M8.5 3.5H4.2M8.5 3.5V7.8" />
              </svg>
            </a>
          </div>
          <p className="mkt-fine">
            Send REGISTER to +263 716 150 206 and our AI sets you up
          </p>

          <div className="mkt-stage">
            <video
              src="/phones/Untitled design (4).mp4"
              autoPlay
              muted
              playsInline
              preload="auto"
            />
          </div>
        </div>

        <div className="mkt-shell" id="why">
          <div className="mkt-strip">
            {POINTS.map((p) => (
              <div className="mkt-strip-item" key={p.title}>
                <h3>{p.title}</h3>
                <p>{p.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-how" id="how">
        <div className="mkt-shell">
          <Reveal>
            <h2 className="mkt-h2">Search. Chat. Buy.</h2>
            <p className="mkt-sub">
              The directory does the finding. WhatsApp does the rest, on the
              phone your customers already carry.
            </p>
          </Reveal>
          <div className="mkt-steps">
            {STEPS.map((step, index) => (
              <Reveal key={step.src} delay={index * 90}>
                <figure className="mkt-step" style={{ margin: 0 }}>
                  <img src={step.src} alt={step.label} loading="lazy" />
                  <span>{step.label}</span>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mkt-markets" id="markets">
        <div className="mkt-shell">
          <Reveal>
            <h2 className="mkt-h2">Zimbabwe today. Twelve markets next.</h2>
            <p className="mkt-sub">
              Live in Harare, Bulawayo and Bindura. Local domains, local
              partners, one standard.
            </p>
          </Reveal>
          <div className="mkt-markets-grid">
            <Reveal>
              <div className="mkt-map-card">
                <AfricaMap />
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="mkt-list">
                {MARKETS.map((market) => (
                  <div
                    key={market.cc}
                    className={`mkt-list-row${market.live ? ' is-live' : ''}`}
                  >
                    <b>{market.cc}</b>
                    <span>{market.city}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="mkt-cta">
        <div className="mkt-shell">
          <Reveal>
            <h2 className="mkt-h2">
              Already have a business card, flyer or banner?
            </h2>
            <p className="mkt-sub">
              Send us a picture and our AI builds the page for you.
            </p>
            <div className="mkt-actions">
              <a
                className="mkt-pill"
                href={REGISTER}
                target="_blank"
                rel="noopener"
              >
                Send REGISTER on WhatsApp
              </a>
              <a
                className="mkt-textlink"
                href="https://wa.me/263716150206"
                target="_blank"
                rel="noopener"
              >
                Send a picture
              </a>
            </div>
            <p className="mkt-note">
              Register now: Send REGISTER to +263 716 150 206
            </p>
          </Reveal>
        </div>
      </section>

      <footer className="mkt-footer">
        <div className="mkt-shell">
          <div className="mkt-footer-grid">
            <div>
              <div className="mkt-footer-brand">
                <img src="/logo-square.png" alt="" width={22} height={22} />
                WA.Directory Zimbabwe
              </div>
              <p>
                The WhatsApp directory for Zimbabwe business. Live in Zimbabwe
                today.
              </p>
            </div>
            <div>
              <h4>Need help?</h4>
              <p>Call or WhatsApp +263 773 791 864</p>
              <a href="https://wa.me/263773791864" target="_blank" rel="noopener">
                Chat on WhatsApp
              </a>
            </div>
            <div>
              <h4>Follow us</h4>
              <a
                href="https://whatsapp.com/channel/0029Vb90F2B60eBcE52vnk1S"
                target="_blank"
                rel="noopener"
              >
                WhatsApp Channel
              </a>
              <a
                href="https://www.facebook.com/people/WA-Directory/61593678647386/"
                target="_blank"
                rel="noopener"
              >
                Facebook
              </a>
              <a
                href="https://www.instagram.com/wadirectory/"
                target="_blank"
                rel="noopener"
              >
                Instagram
              </a>
              <a
                href="https://www.linkedin.com/company/144936896"
                target="_blank"
                rel="noopener"
              >
                LinkedIn
              </a>
            </div>
          </div>
          <div className="mkt-fineprint">
            <span>
              © {new Date().getFullYear()} WA.Directory. A WA.Directory Africa
              platform.
            </span>
            <span>Made for Zimbabwe businesses</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
