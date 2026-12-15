import type { Metadata } from 'next';
import { isLocale, MESSAGES } from './i18n';
import type { Messages } from '@/messages/uz';

/** Translated <title> for a page: meta('nav', 'services'). */
export function pageTitle<N extends keyof Messages>(namespace: N, key: keyof Messages[N]) {
  return async ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
    const { locale } = await params;
    return { title: String(MESSAGES[isLocale(locale) ? locale : 'uz'][namespace][key]) };
  };
}
