'use client'

// Round product photo pins.
//
// A seller's uploaded product replaces its category glyph on the map, so a
// shopper can spot a wardrobe, sofa or phone at a glance. The photo is cropped
// to a circle here; the white ring, drop shadow and selected ring are drawn as
// circle layers in the map style, which keeps hundreds of pins cheap compared
// with baking the frame into every raster.

import type maplibregl from 'maplibre-gl'
import { sanitizeKey } from './category-pin'

/** Logical diameter of the photo disc (the map draws it at 2x). */
export const PRODUCT_PIN_SIZE = 48
const RASTER = 2

export function productPinImageId(imageUrl: string): string {
  return 'product-img-' + sanitizeKey(imageUrl)
}

const rasterCache = new Map<string, ImageData>()
const failedUrls = new Set<string>()

function loadPhoto(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('product photo failed to load'))
    img.src = src
  })
}

// Square, centre-cropped, circularly clipped - transparent outside the disc so
// the white ring behind it reads as a frame.
function roundPhoto(img: HTMLImageElement): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = PRODUCT_PIN_SIZE * RASTER
  canvas.height = PRODUCT_PIN_SIZE * RASTER
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas 2d context')

  const half = canvas.width / 2
  ctx.save()
  ctx.beginPath()
  ctx.arc(half, half, half - 1, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()

  const shortest = Math.min(img.width, img.height)
  const sx = (img.width - shortest) / 2
  const sy = (img.height - shortest) / 2
  ctx.drawImage(img, sx, sy, shortest, shortest, 0, 0, canvas.width, canvas.height)
  ctx.restore()

  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

/**
 * Make every product photo available to `icon-image`. Registered images survive
 * re-renders but not basemap swaps, so the raster cache keeps a style change
 * from hitting the network again.
 */
export async function ensureProductPinImages(
  map: maplibregl.Map,
  urls: Array<string | null | undefined>
): Promise<Set<string>> {
  const ready = new Set<string>()
  const unique = Array.from(
    new Set(urls.filter((url): url is string => typeof url === 'string' && url.trim() !== ''))
  )

  await Promise.all(
    unique.map(async url => {
      if (failedUrls.has(url)) return
      const id = productPinImageId(url)
      try {
        let data = rasterCache.get(url)
        if (!data) {
          data = roundPhoto(await loadPhoto(url))
          rasterCache.set(url, data)
        }
        if (!map.hasImage(id)) map.addImage(id, data, { pixelRatio: RASTER })
        ready.add(url)
      } catch {
        // Missing file or blocked CORS: the pin falls back to its category glyph.
        failedUrls.add(url)
      }
    })
  )

  return ready
}
