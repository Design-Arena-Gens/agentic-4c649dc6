import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Whiteboard Animation Studio',
  description: 'Create stunning whiteboard animations',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
