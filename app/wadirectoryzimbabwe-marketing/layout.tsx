import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'WA.Directory Zimbabwe | The WhatsApp directory for Zimbabwe business',
  description:
    'WA.Directory connects buyers with verified local businesses over WhatsApp. Free business website, free online shop, free themed QR codes, free analytics. Live in Zimbabwe today.',
}

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#ffffff',
        color: '#0f172a',
        fontFamily:
          'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {children}
    </div>
  )
}
