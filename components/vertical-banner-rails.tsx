import type { VerticalBanner } from '@/lib/vertical-banners'

function BannerCard({ banner, className = '' }: { banner: VerticalBanner; className?: string }) {
  const inner = (
    <div
      className={`relative h-full overflow-hidden rounded-2xl border border-white/80 bg-gradient-to-b from-whatsapp-600 to-emerald-800 shadow-[0_12px_32px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.3)] transition-transform duration-200 hover:-translate-y-0.5 ${className}`}
    >
      {banner.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={banner.image_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center p-4 text-center">
          <p className="text-sm font-bold leading-snug text-white">{banner.title || banner.text}</p>
        </div>
      )}

      {(banner.image_url || banner.link) && (banner.title || banner.text || banner.link) && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3">
          {banner.title && <p className="text-xs font-bold leading-tight text-white">{banner.title}</p>}
          {banner.text && <p className="mt-1 line-clamp-3 text-[10px] leading-snug text-white/85">{banner.text}</p>}
          {banner.link && (
            <span className="mt-2 inline-block rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-bold text-text-primary">
              {banner.link_label || 'Learn more'}
            </span>
          )}
        </div>
      )}
    </div>
  )

  if (!banner.link) return inner
  const external = banner.link.startsWith('http')
  return (
    <a
      href={banner.link}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="block h-full"
    >
      {inner}
    </a>
  )
}

function splitSides(banners: VerticalBanner[]): { left: VerticalBanner[]; right: VerticalBanner[] } {
  const left: VerticalBanner[] = []
  const right: VerticalBanner[] = []
  let next: 'left' | 'right' = 'left'
  for (const banner of banners) {
    if (banner.side === 'left') left.push(banner)
    else if (banner.side === 'right') right.push(banner)
    else {
      if (next === 'left') left.push(banner)
      else right.push(banner)
      next = next === 'left' ? 'right' : 'left'
    }
  }
  return { left, right }
}

/** Fixed portrait rails for very wide screens. */
export function VerticalBannerRails({ banners }: { banners: VerticalBanner[] }) {
  if (!banners.length) return null
  const { left, right } = splitSides(banners)

  const rail = (items: VerticalBanner[], side: 'left' | 'right') => {
    if (!items.length) return null
    return (
      <div
        className={`pointer-events-none fixed inset-y-0 z-20 hidden w-44 items-start justify-center pt-24 2xl:flex ${
          side === 'left' ? 'left-2' : 'right-2'
        }`}
      >
        <div className="pointer-events-auto max-h-[calc(100vh-7rem)] w-full space-y-3 overflow-y-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map(banner => (
            <div key={banner.id} className="aspect-[9/16] w-full">
              <BannerCard banner={banner} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      {rail(left, 'left')}
      {rail(right, 'right')}
    </>
  )
}

/** Swipeable portrait strip shown below the hero until the fixed rails fit. */
export function VerticalBannerStrip({ banners }: { banners: VerticalBanner[] }) {
  if (!banners.length) return null
  return (
    <section aria-label="Sponsored banners" className="2xl:hidden">
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {banners.map(banner => (
          <div key={banner.id} className="aspect-[9/16] w-36 shrink-0 snap-start sm:w-44">
            <BannerCard banner={banner} />
          </div>
        ))}
      </div>
    </section>
  )
}
