'use client'

import { useEffect, useRef, useState } from 'react'

export function AfricaMap() {
  const ref = useRef<HTMLDivElement>(null)
  const [svg, setSvg] = useState('')

  useEffect(() => {
    let alive = true
    fetch('/map.svg')
      .then((r) => (r.ok ? r.text() : ''))
      .then((text) => {
        if (alive) setSvg(text)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('is-lit')
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            el.classList.add('is-lit')
            observer.disconnect()
          }
        })
      },
      { threshold: 0.25 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="mkt-map" ref={ref}>
      <div
        className="map-host"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div
        className="mkt-legend"
        style={{
          marginTop: '1.4rem',
          fontSize: 12,
          color: '#6e6e73',
          display: 'flex',
          alignItems: 'center',
          gap: '18px',
          justifyContent: 'flex-end',
        }}
      >
        <b style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 600, color: '#1d1d1f' }}>
          <span
            style={{ width: '8px', height: '8px', borderRadius: '999px', background: '#25d366', display: 'inline-block' }}
          />
          Zimbabwe live
        </b>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', whiteSpace: 'nowrap' }}>
          <span
            style={{ width: '8px', height: '8px', borderRadius: '999px', background: '#d6d6dc', display: 'inline-block' }}
          />
          12 markets next
        </span>
      </div>
    </div>
  )
}
