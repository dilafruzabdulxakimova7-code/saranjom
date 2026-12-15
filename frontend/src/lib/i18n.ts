import type { Locale } from '@saranjom/shared';
import ru from '@/messages/ru';
import uz from '@/messages/uz';

export const LOCALES: readonly Locale[] = ['uz', 'ru'];
export const DEFAULT_LOCALE: Locale = 'uz';
export const MESSAGES = { uz, ru };
export const isLocale = (value: string): value is Locale => LOCALES.includes(value as Locale);
