'use client'

// Coloured category badge for list rows.
// Matches the map pins: same lucide glyph, same category accent colour,
// white icon on the coloured body. Selected rows use the selected-pin green.

import type { CSSProperties, ComponentType } from 'react'
import type { LucideProps } from 'lucide-react'
import { accentFor, doodleFor, LUCIDE_DOODLES } from '@/lib/category-style'

interface CategoryBadgeProps {
  categories?: string[] | null
  className?: string
  iconClassName?: string
  strokeWidth?: number
  selected?: boolean
}

function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16)
  const r = Math.min(255, Math.max(0, (num >> 16) + Math.round((255 * percent) / 100)))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round((255 * percent) / 100)))
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round((255 * percent) / 100)))
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

export default function CategoryBadge({
  categories,
  className = 'w-10 h-10 rounded-2xl',
  iconClassName = 'w-5 h-5',
  strokeWidth = 2.25,
  selected = false,
}: CategoryBadgeProps) {
  const hit = categories && categories.length > 0 ? doodleFor(categories) : null
  const Icon = (hit?.icon || LUCIDE_DOODLES.Other) as ComponentType<LucideProps>
  const accent = selected ? '#128C7E' : accentFor(categories)
  const style: CSSProperties = {
    background: `linear-gradient(180deg, ${accent}, ${shadeColor(accent, -15)})`,
    border: `1px solid ${accent}`,
    boxShadow: '0 4px 10px rgba(15, 23, 42, 0.18)',
  }

  return (
    <div
      className={`${className} flex items-center justify-center text-white shrink-0`}
      style={style}
    >
      <Icon className={iconClassName} strokeWidth={strokeWidth} aria-hidden="true" />
    </div>
  )
}
