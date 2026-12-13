import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { isLocale, LOCALES, MESSAGES } from '@/lib/i18n';
import '../globals.css';

const manrope = Manrope({ subsets: ['latin', 'latin-ext', 'cyrillic'], variable: '--font-manrope', display: 'swap' });

export const generateStaticParams = () => LOCALES.map((locale) => ({ locale }));
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const { meta } = MESSAGES[isLocale(locale) ? locale : 'uz'];
  return {
    title: { default: meta.title, template: '%s · SARANJOM' },
    description: meta.description,
    manifest: '/manifest.webmanifest',
    icons: { icon: [{ url: '/icons/icon.svg', type: 'image/svg+xml' }, { url: '/icons/favicon-32.png', sizes: '32x32' }], apple: '/icons/apple-touch-icon.png' },
    openGraph: { title: meta.title, description: meta.description, siteName: 'SARANJOM', images: ['/brand/og-image.png'], type: 'website' },
    appleWebApp: { capable: true, title: 'SARANJOM', statusBarStyle: 'default' },
  };
}

export const viewport: Viewport = { themeColor: '#faf9f5', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} className={manrope.variable} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">
        <Providers locale={locale}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
