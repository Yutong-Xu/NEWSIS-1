import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

const assetBase = process.env.GITHUB_PAGES === '1' ? '/NEWSIS-1' : ''

export const metadata: Metadata = {
  title: 'New SIS · Course Registration',
  description: 'Explore courses, compare schedules, resolve time conflicts and prepare backup plans in this interactive registration prototype.',
    icons: {
    icon: [
      {
        url: `${assetBase}/icon-light-32x32.png`,
        media: '(prefers-color-scheme: light)',
      },
      {
        url: `${assetBase}/icon-dark-32x32.png`,
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: `${assetBase}/icon.svg`,
        type: 'image/svg+xml',
      },
    ],
    apple: `${assetBase}/apple-icon.png`,
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#faf8fd',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:"try{var theme=localStorage.getItem('newsis:v1:theme');if(theme==='ocean'||theme==='forest')document.documentElement.dataset.newsisTheme=theme}catch(e){}"}}/></head>
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
