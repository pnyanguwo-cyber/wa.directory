'use client'

import { useEffect, useRef, useState } from 'react'

const CITIES = [
  { cc: '.co.zw', name: 'Harare · live', i: 0, home: true },
  { cc: '.ma', name: 'Rabat', i: 1 },
  { cc: '.eg', name: 'Cairo', i: 2 },
  { cc: '.ng', name: 'Abuja', i: 3 },
  { cc: '.gh', name: 'Accra', i: 4 },
  { cc: '.et', name: 'Addis Ababa', i: 5 },
  { cc: '.ke', name: 'Nairobi', i: 6 },
  { cc: '.zm', name: 'Lusaka', i: 7 },
  { cc: '.mw', name: 'Lilongwe', i: 8 },
  { cc: '.mz', name: 'Maputo', i: 9 },
  { cc: '.bw', name: 'Gaborone', i: 10 },
  { cc: '.na', name: 'Windhoek', i: 11 },
  { cc: '.co.za', name: 'Pretoria', i: 12 },
]

export function AfricaMap() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [svgHtml, setSvgHtml] = useState('')
  const [progress, setProgress] = useState(0)
  const [count, setCount] = useState(0)

  useEffect(() => {
    fetch('/map.svg')
      .then((r) => r.text())
      .then(setSvgHtml)
      .catch(() => {})
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let raf = 0
    let started = false
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !started) {
            started = true
            const start = performance.now()
            const dur = 2400
            const tick = (now: number) => {
              const t = Math.min(1, (now - start) / dur)
              // ease out
              const eased = 1 - Math.pow(1 - t, 3)
              setProgress(eased)
              setCount(Math.round(eased * 12))
              if (t < 1) raf = requestAnimationFrame(tick)
              else {
                setProgress(1)
                setCount(12)
              }
            }
            raf = requestAnimationFrame(tick)
          }
        })
      },
      { threshold: 0.3 }
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      style={{ '--sc-p': progress } as React.CSSProperties}
      className="marketing-map"
    >
      <style>{`
        .marketing-map { position: relative; }
        .marketing-map .map-svg { width: 100%; height: 100%; display: block; }
        .marketing-map .map-svg .grat path { fill: none; stroke: rgba(15,23,42,.08); stroke-width: .7; }
        .marketing-map .map-svg .land path { fill: rgba(15,23,42,.04); stroke: rgba(15,23,42,.18); stroke-width: .8; }
        .marketing-map .map-svg .glow path {
          fill: rgba(37,211,102,.18); stroke: rgba(37,211,102,.85); stroke-width: 1;
          --lit: clamp(0, calc((var(--sc-p, 0) * 14 - var(--i, 0) - 1) / 0.8), 1);
          opacity: calc(.06 + .94 * var(--lit));
        }
        .marketing-map .map-svg .glow path[style*="--i:0"] { --lit: 1; opacity: 1; }
        .marketing-map .map-svg .glow path:not([data-ignition]) { opacity: .06; }
        .marketing-map .map-svg .arcs path {
          fill: none; stroke: #25D366; stroke-width: 1.6; stroke-linecap: round;
          stroke-dasharray: 1;
          stroke-dashoffset: calc(1 - clamp(0, calc((var(--sc-p, 0) * 14 - var(--i, 0) - 1) / .8), 1));
        }
        .marketing-map .map-svg .nodes .node {
          --lit: clamp(0, calc((var(--sc-p, 0) * 14 - var(--i, 0) - 1) / 0.8), 1);
          opacity: var(--lit);
        }
        .marketing-map .map-svg .nodes .node-dot { fill: #25D366; }
        .marketing-map .map-svg .nodes .lbl { font: 600 13px Inter, system-ui, sans-serif; letter-spacing: .08em; fill: #64748b; text-anchor: middle; }
        .marketing-map .map-svg .nodes .node-ring { fill: none; stroke: rgba(37,211,102,.5); stroke-width: 1.5; animation: home-pulse 2.8s ease-out infinite; transform-box: fill-box; transform-origin: center; }
        .marketing-map .map-svg .nodes .node-home { fill: #25D366; }
        .marketing-map .map-svg .nodes .lbl-home { font: 700 15px Inter, system-ui, sans-serif; letter-spacing: .1em; fill: #25D366; text-anchor: middle; }
        @keyframes home-pulse {
          0% { transform: scale(.6); opacity: .9; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .marketing-map .map-svg .glow path[data-ignition] { opacity: 1; }
          .marketing-map .map-svg .arcs path { stroke-dashoffset: 0; }
          .marketing-map .map-svg .nodes .node { opacity: 1; }
        }
      `}</style>

      <div
        style={{ position: 'relative', height: 'min(70vh, 640px)' }}
        dangerouslySetInnerHTML={{ __html: svgHtml }}
      />

      <div
        style={{
          position: 'absolute',
          top: '8%',
          left: 0,
          right: 0,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            fontSize: 'clamp(2.4rem, 6vw, 4.4rem)',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {count}
          <span style={{ color: '#94a3b8', fontSize: '.45em', marginLeft: '.15em' }}>
            / 12
          </span>
        </div>
        <div
          style={{
            marginTop: '.5rem',
            fontSize: 11,
            letterSpacing: '.16em',
            textTransform: 'uppercase',
            color: '#64748b',
            fontWeight: 600,
          }}
        >
          Countries on the roadmap
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: '6%',
          left: 0,
          right: 0,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <p style={{ fontWeight: 700, fontSize: 'clamp(1.1rem, 2vw, 1.5rem)', margin: 0 }}>
          Twelve markets. One directory.
        </p>
      </div>

      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '.4rem',
          marginTop: '1rem',
        }}
      >
        {CITIES.map((c) => (
          <li
            key={c.cc}
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '.6rem',
              fontSize: 13,
              opacity:
                c.i === 0 ? 1 : 0.3 + 0.7 * (progress * 14 - c.i - 1 > 0 ? 1 : 0),
              color: c.home ? '#25D366' : '#64748b',
            }}
          >
            <b
              style={{
                color: c.home ? '#25D366' : '#25D366',
                fontWeight: 700,
                minWidth: '3.6rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {c.cc}
            </b>
            <span>{c.name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
