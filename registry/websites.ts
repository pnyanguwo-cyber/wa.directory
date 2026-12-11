import type { ComponentType } from 'react'
import type { ThemeProps } from '@/lib/site-view'

export interface WebsiteThemeMeta {
  id: string
  name: string
  version: string
  family: string
  description: string
  orientations: string[]
  defaultOrientation: string
  supports: {
    cart: boolean
    voiceOnly: boolean
    dark: boolean
    reducedMotion: boolean
  }
  preview: {
    desktop: string
    mobile: string
    /** Optimised card thumbnail shown in the portal theme picker. */
    card?: string
  }
}

export interface WebsiteThemeEntry {
  load: () => Promise<{ default: ComponentType<ThemeProps> }>
  meta: WebsiteThemeMeta
}

export const WEBSITE_THEMES: Record<string, WebsiteThemeEntry> = {
  atlas: {
    load: () => import('@/themes/atlas/index'),
    meta: {
      id: 'atlas',
      name: 'Atlas',
      version: '1.1.0',
      family: 'atlas',
      description: 'High-tech hardware & gadget store layout with dynamic reactive telemetry and quick inspect.',
      orientations: ['split', 'stacked'],
      defaultOrientation: 'split',
      supports: { cart: false, voiceOnly: true, dark: true, reducedMotion: true },
      preview: {
        desktop: '/previews/atlas/desktop.png',
        mobile: '/previews/atlas/mobile.png',
        card: '/previews/atlas/card.webp',
      },
    },
  },
  monolith: {
    load: () => import('@/themes/monolith/index'),
    meta: {
      id: 'monolith',
      name: 'Monolith',
      version: '1.0.0',
      family: 'monolith',
      description: 'Immersive full-bleed hero with a dark editorial presence.',
      orientations: ['immersive', 'stacked'],
      defaultOrientation: 'immersive',
      supports: { cart: false, voiceOnly: true, dark: true, reducedMotion: true },
      preview: {
        desktop: '/previews/monolith/desktop.png',
        mobile: '/previews/monolith/mobile.png',
        card: '/previews/monolith/card.webp',
      },
    },
  },
  smooth: {
    load: () => import('@/themes/smooth/index'),
    meta: {
      id: 'smooth',
      name: 'Smooth',
      version: '1.0.0',
      family: 'monolith',
      description: 'Monolith, softened: rounded glass panels, pill controls and a calmer seal, with the Atlas touch.',
      orientations: ['immersive', 'stacked'],
      defaultOrientation: 'immersive',
      supports: { cart: false, voiceOnly: true, dark: true, reducedMotion: true },
      preview: {
        desktop: '/previews/smooth/desktop.png',
        mobile: '/previews/smooth/mobile.png',
        card: '/previews/smooth/card.webp',
      },
    },
  },
  market: {
    load: () => import('@/themes/market/index'),
    meta: {
      id: 'market',
      name: 'Market',
      version: '1.1.0',
      family: 'market',
      description: 'Grand flagship storefront layout with cinematic cover hero, dynamic pointer-reactive ambient background, real-time search & category filters, Quick-Inspect modal, gallery lightbox, and full WhatsApp cart integration.',
      orientations: ['catalogue', 'stacked'],
      defaultOrientation: 'catalogue',
      supports: { cart: true, voiceOnly: true, dark: true, reducedMotion: true },
      preview: {
        desktop: '/previews/market/desktop.png',
        mobile: '/previews/market/mobile.png',
        card: '/previews/market/card.webp',
      },
    },
  },
  academy: {
    load: () => import('@/themes/academy/index'),
    meta: {
      id: 'academy',
      name: 'Academy',
      version: '1.0.0',
      family: 'academy',
      description: 'School & education layout: calm slate hero, serif headlines, enrolment CTA banner, category-aware school copy, and every section editable/removable.',
      orientations: ['stacked'],
      defaultOrientation: 'stacked',
      supports: { cart: false, voiceOnly: true, dark: true, reducedMotion: true },
      preview: {
        desktop: '/previews/academy/card.jpg',
        mobile: '/previews/academy/card.jpg',
        card: '/previews/academy/card.jpg',
      },
    },
  },
  campus: {
    load: () => import('@/themes/campus/index'),
    meta: {
      id: 'campus',
      name: 'Campus',
      version: '1.0.0',
      family: 'campus',
      description: 'Training provider & tutoring centre layout: warm slate hero, serif headlines, enrolment CTA banner, category-aware school copy, and every section editable/removable.',
      orientations: ['stacked'],
      defaultOrientation: 'stacked',
      supports: { cart: false, voiceOnly: true, dark: true, reducedMotion: true },
      preview: {
        desktop: '/previews/campus/card.jpg',
        mobile: '/previews/campus/card.jpg',
        card: '/previews/campus/card.jpg',
      },
    },
  },
}

export async function resolveTheme(id: string): Promise<WebsiteThemeEntry | null> {
  if (!id) return null
  return WEBSITE_THEMES[id] ?? null
}
