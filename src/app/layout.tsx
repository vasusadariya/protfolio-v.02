import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { nameOf } from '@/features/home/content';
import { getContent } from '@/features/home/store';
import './globals.css';

/** Archivo (SIL Open Font License) is one variable font: set narrow for body copy... */
const body = localFont({
  src: './fonts/Archivo.woff2',
  variable: '--font-body',
  weight: '600',
  declarations: [{ prop: 'font-stretch', value: '78%' }],
});

/** ...and wide for the headlines. */
const wide = localFont({
  src: './fonts/Archivo.woff2',
  variable: '--font-wide',
  weight: '700',
  declarations: [{ prop: 'font-stretch', value: '125%' }],
});

export async function generateMetadata(): Promise<Metadata> {
  const { words } = await getContent();
  return { title: nameOf(words), description: words.search };
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${body.variable} ${wide.variable}`}>
      <body>{children}</body>
    </html>
  );
}
