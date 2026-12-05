'use client'

import { AfricaMap } from '@/components/marketing/africa-map'

const SELLING_POINTS = [
  'Free business website',
  'Free online shop connected to WhatsApp',
  'Free themed QR codes',
  'Free business analytics',
]

const PHONES = [
  '/phones/Untitled design (32).png',
  '/phones/Untitled design (33).png',
  '/phones/Untitled design (35).png',
]

export default function MarketingPage() {
  return (
    <main style={{ background: '#ffffff', color: '#0f172a' }}>
      {/* Top bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            padding: '0.9rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <a
            href="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '.6rem',
              textDecoration: 'none',
              color: '#0f172a',
              fontWeight: 700,
            }}
          >
            <img
              src="/logo-square.png"
              alt="WA.Directory"
              width={32}
              height={32}
              style={{ borderRadius: 8 }}
            />
            <span>WA.Directory Zimbabwe</span>
          </a>
          <a
            href="https://wa.me/263716150206?text=REGISTER"
            target="_blank"
            rel="noopener"
            style={{
              background: '#25D366',
              color: '#06130c',
              fontWeight: 600,
              padding: '.6rem 1.1rem',
              borderRadius: 999,
              textDecoration: 'none',
              fontSize: 14,
            }}
          >
            Register now
          </a>
        </div>
      </header>

      {/* Hero */}
      <section
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: 'clamp(2rem, 6vh, 4rem) 1.25rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '2.5rem',
          alignItems: 'center',
        }}
      >
        <div>
          <p
            style={{
              color: '#25D366',
              fontWeight: 600,
              letterSpacing: '.14em',
              textTransform: 'uppercase',
              fontSize: 12,
              margin: '0 0 1rem',
            }}
          >
            Live in Zimbabwe today
          </p>
          <h1
            style={{
              fontSize: 'clamp(2.2rem, 5vw, 3.6rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              fontWeight: 800,
              margin: '0 0 1.2rem',
            }}
          >
            The WhatsApp directory for Zimbabwe business
          </h1>
          <p
            style={{
              fontSize: 17,
              lineHeight: 1.6,
              color: '#475569',
              margin: '0 0 1.6rem',
              maxWidth: 520,
            }}
          >
            Buyers find verified local shops and services in seconds, then chat
            with the owner directly on WhatsApp. No app to install.
          </p>

          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: '0 0 1.8rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '.55rem',
            }}
          >
            {SELLING_POINTS.map((p) => (
              <li
                key={p}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '.6rem',
                  fontWeight: 600,
                  fontSize: 15,
                }}
              >
                <span style={{ color: '#25D366', fontSize: 18 }}>✓</span>
                {p}
              </li>
            ))}
          </ul>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.8rem' }}>
            <a
              href="https://wa.me/263716150206?text=REGISTER"
              target="_blank"
              rel="noopener"
              style={{
                background: '#25D366',
                color: '#06130c',
                fontWeight: 600,
                padding: '1rem 1.5rem',
                borderRadius: 999,
                textDecoration: 'none',
                fontSize: 15,
              }}
            >
              Send REGISTER on WhatsApp
            </a>
            <a
              href="https://wadirectory.co.zw"
              target="_blank"
              rel="noopener"
              style={{
                color: '#0f172a',
                fontWeight: 500,
                padding: '1rem .4rem',
                borderBottom: '1px solid #cbd5e1',
                textDecoration: 'none',
                fontSize: 15,
              }}
            >
              Open the directory
            </a>
          </div>
          <p style={{ fontSize: 12, color: '#94a3b8', marginTop: '1rem' }}>
            Send REGISTER to +263 716 150 206 and let our AI guide you.
          </p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <video
            src="/phones/Untitled design (4).mp4"
            autoPlay
            muted
            playsInline
            preload="auto"
            style={{
              width: '100%',
              maxWidth: 320,
              borderRadius: 24,
              boxShadow: '0 20px 60px rgba(15,23,42,0.18)',
            }}
          />
        </div>
      </section>

      {/* How it works */}
      <section
        style={{
          background: '#f8fafc',
          padding: 'clamp(2.5rem, 6vh, 4.5rem) 1.25rem',
        }}
      >
        <div style={{ maxWidth: 1180, margin: '0 auto' }}>
          <h2
            style={{
              fontSize: 'clamp(1.6rem, 3.5vw, 2.4rem)',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              margin: '0 0 .6rem',
            }}
          >
            From search to sale, inside one chat
          </h2>
          <p style={{ color: '#475569', maxWidth: 620, margin: '0 0 2rem' }}>
            The directory does the finding. WhatsApp does the rest, on the phone
            your customers already carry.
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '1.5rem',
              alignItems: 'start',
            }}
          >
            {PHONES.map((src, idx) => (
              <div key={src} style={{ textAlign: 'center' }}>
                <img
                  src={src}
                  alt={`WA.Directory app screen ${idx + 1}`}
                  style={{
                    width: '100%',
                    maxWidth: 240,
                    margin: '0 auto',
                    borderRadius: 20,
                    boxShadow: '0 12px 32px rgba(15,23,42,0.12)',
                  }}
                />
                <p
                  style={{
                    marginTop: '1rem',
                    fontWeight: 600,
                    fontSize: 14,
                    color: '#0f172a',
                  }}
                >
                  {idx === 0
                    ? 'Search in plain words'
                    : idx === 1
                    ? 'Tap into the chat'
                    : 'Buy with confidence'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Map / expansion */}
      <section
        style={{
          padding: 'clamp(2.5rem, 6vh, 4.5rem) 1.25rem',
        }}
      >
        <div style={{ maxWidth: 1180, margin: '0 auto' }}>
          <h2
            style={{
              fontSize: 'clamp(1.6rem, 3.5vw, 2.4rem)',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              margin: '0 0 .6rem',
            }}
          >
            Zimbabwe today. Twelve markets on the roadmap.
          </h2>
          <p style={{ color: '#475569', maxWidth: 620, margin: '0 0 2rem' }}>
            Live in Harare, Bulawayo and Bindura. Local domains, local partners,
            one standard.
          </p>
          <AfricaMap />
        </div>
      </section>

      {/* Register CTA */}
      <section
        style={{
          background: '#25D366',
          color: '#06130c',
          padding: 'clamp(2.5rem, 6vh, 4.5rem) 1.25rem',
        }}
      >
        <div
          style={{
            maxWidth: 820,
            margin: '0 auto',
            textAlign: 'center',
          }}
        >
          <h2
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.8rem)',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              margin: '0 0 1rem',
            }}
          >
            Already have a business card, flyer or banner?
          </h2>
          <p style={{ fontSize: 17, margin: '0 0 1.6rem', opacity: 0.9 }}>
            Send us a picture and let the AI do the work for you.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.8rem', justifyContent: 'center' }}>
            <a
              href="https://wa.me/263716150206?text=REGISTER"
              target="_blank"
              rel="noopener"
              style={{
                background: '#06130c',
                color: '#25D366',
                fontWeight: 600,
                padding: '1rem 1.6rem',
                borderRadius: 999,
                textDecoration: 'none',
                fontSize: 15,
              }}
            >
              Send REGISTER on WhatsApp
            </a>
            <a
              href="https://wa.me/263716150206"
              target="_blank"
              rel="noopener"
              style={{
                background: 'transparent',
                color: '#06130c',
                fontWeight: 600,
                padding: '1rem 1.6rem',
                borderRadius: 999,
                border: '2px solid #06130c',
                textDecoration: 'none',
                fontSize: 15,
              }}
            >
              Send a picture
            </a>
          </div>
          <p style={{ fontSize: 13, marginTop: '1.2rem', opacity: 0.85 }}>
            Register now: Send REGISTER to +263 716 150 206
          </p>
        </div>
      </section>

      {/* Footer / contact */}
      <footer
        style={{
          background: '#0f172a',
          color: '#e2e8f0',
          padding: '3rem 1.25rem 2rem',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '2rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem', fontWeight: 700, marginBottom: '1rem' }}>
              <img src="/logo-square.png" alt="" width={28} height={28} style={{ borderRadius: 6 }} />
              WA.Directory Zimbabwe
            </div>
            <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.6 }}>
              The WhatsApp directory for Zimbabwe business. Live in Zimbabwe today.
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: 13, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', color: '#25D366', margin: '0 0 .8rem' }}>
              Need help?
            </h3>
            <p style={{ fontSize: 14, margin: '0 0 .4rem' }}>Call or WhatsApp +263 773 791 864</p>
            <a
              href="https://wa.me/263773791864"
              target="_blank"
              rel="noopener"
              style={{ color: '#e2e8f0', fontSize: 14, textDecoration: 'underline' }}
            >
              Chat on WhatsApp
            </a>
          </div>
          <div>
            <h3 style={{ fontSize: 13, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', color: '#25D366', margin: '0 0 .8rem' }}>
              Follow us
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem', fontSize: 14 }}>
              <a href="https://whatsapp.com/channel/0029Vb90F2B60eBcE52vnk1S" target="_blank" rel="noopener" style={{ color: '#e2e8f0', textDecoration: 'none' }}>
                WhatsApp Channel
              </a>
              <a href="https://www.facebook.com/people/WA-Directory/61593678647386/" target="_blank" rel="noopener" style={{ color: '#e2e8f0', textDecoration: 'none' }}>
                Facebook
              </a>
              <a href="https://www.instagram.com/wadirectory/" target="_blank" rel="noopener" style={{ color: '#e2e8f0', textDecoration: 'none' }}>
                Instagram
              </a>
              <a href="https://www.linkedin.com/company/144936896/admin/dashboard/" target="_blank" rel="noopener" style={{ color: '#e2e8f0', textDecoration: 'none' }}>
                LinkedIn
              </a>
            </div>
          </div>
        </div>
        <div
          style={{
            maxWidth: 1180,
            margin: '2rem auto 0',
            paddingTop: '1.2rem',
            borderTop: '1px solid #1e293b',
            fontSize: 12,
            color: '#64748b',
            textAlign: 'center',
          }}
        >
          © {new Date().getFullYear()} WA.Directory. A WA.Directory Africa platform.
        </div>
      </footer>
    </main>
  )
}
