'use client'

import { zimbabweCities } from '@/data/zimbabwe-locations'

export default function CityPicker({
  selected,
  onChange,
  exclude = [],
  label = 'Pick cities',
  hint,
}: {
  selected: string[]
  onChange: (next: string[]) => void
  exclude?: string[]
  label?: string
  hint?: string
}) {
  const excluded = new Set(exclude.map(c => c.toLowerCase()))
  const cities = zimbabweCities.filter(c => !excluded.has(c.name.toLowerCase()))

  function toggle(name: string) {
    onChange(selected.includes(name) ? selected.filter(c => c !== name) : [...selected, name])
  }

  return (
    <div className="rounded-2xl border border-gray-200/80 bg-surface/40 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-text-primary">{label}</p>
        <span className="text-[10px] font-semibold text-text-secondary">{selected.length} selected</span>
      </div>
      {hint && <p className="mb-2 text-[10px] leading-relaxed text-text-secondary">{hint}</p>}
      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
        {cities.map(city => {
          const active = selected.includes(city.name)
          return (
            <button
              key={city.name}
              type="button"
              onClick={() => toggle(city.name)}
              className={`h-7 rounded-full border px-2.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'border-whatsapp-500 bg-whatsapp-500 text-white'
                  : 'border-gray-200 bg-white text-text-secondary hover:bg-surface'
              }`}
            >
              {city.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
