'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

const TIME_ZONE = 'Asia/Tashkent';

export function useFormat() {
  const locale = useLocale();
  const t = useTranslations('common');
  return useMemo(() => {
    // uz-UZ month names are missing in some browsers, so dates use the Russian-style numeric layout for uz.
    const tag = locale === 'ru' ? 'ru-RU' : 'uz-Latn-UZ';
    const group = (n: number) => new Intl.NumberFormat('ru-RU').format(n);
    const date = new Intl.DateTimeFormat(locale === 'ru' ? tag : 'ru-RU', { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = new Intl.DateTimeFormat('ru-RU', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
    return {
      money: (value: number) => `${group(value)} ${t('sum')}`,
      date: (iso: string) => date.format(new Date(iso)),
      dateTime: (iso: string) => `${date.format(new Date(iso))}, ${time.format(new Date(iso))}`,
      time: (iso: string) => time.format(new Date(iso)),
    };
  }, [locale, t]);
}

/** Picks nameUz/nameRu style fields by the current language. */
export function useLocalized() {
  const locale = useLocale();
  return <T extends object>(item: T, field: 'name' | 'description' | 'serviceName' | 'areaName' = 'name'): string =>
    (item as Record<string, string>)[`${field}${locale === 'ru' ? 'Ru' : 'Uz'}`] ?? '';
}
