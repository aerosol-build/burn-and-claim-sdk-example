import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'Reclaim SOL',
  description: "Get back the rent a Solana wallet's empty token accounts hold.",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 560, margin: '48px auto' }}>
        {children}
      </body>
    </html>
  )
}
