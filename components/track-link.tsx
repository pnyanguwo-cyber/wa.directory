'use client'

import { trackEvent, type StatsEventType } from '@/lib/track'

export default function TrackLink({
  href,
  businessId,
  type,
  className,
  title,
  ariaLabel,
  newTab = true,
  children,
}: {
  href: string
  businessId: string
  type: StatsEventType
  className?: string
  title?: string
  ariaLabel?: string
  // tel: links stay in the same tab; outbound links open a new one.
  newTab?: boolean
  children: React.ReactNode
}) {
  function handleClick() {
    if (businessId) trackEvent(businessId, type)
  }

  return (
    <a
      href={href}
      onClick={handleClick}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
      className={className}
      title={title}
      aria-label={ariaLabel}
    >
      {children}
    </a>
  )
}