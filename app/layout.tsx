import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import '@fontsource/libre-franklin/400.css';
import '@fontsource/libre-franklin/500.css';
import '@fontsource/libre-franklin/700.css';
import './globals.css';
import Shell from '@/components/Shell';
import { SITE } from '@/content/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: 'vasu (｀・ω・´)', template: '%s · vasu' },
  description: 'vasu sadariya: backend + ai engineer, final-year ece at nit surat. projects, work, wins and a log, grown as a tree.',
  openGraph: { type: 'website', siteName: 'vasu', url: SITE.url },
  twitter: { card: 'summary' },
};

export const viewport: Viewport = {
  themeColor: '#2a282c',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={null}>
          <Shell />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
