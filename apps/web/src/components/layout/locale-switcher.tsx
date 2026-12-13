'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { LOCALES } from '@/lib/i18n';

export function LocaleSwitcher({ light }: { light?: boolean }) {
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const t = useTranslations('nav');
  return (
    <div role="group" aria-label={t('language')} className="inline-flex rounded-full border border-current/20 p-0.5">
      {LOCALES.map((code) => (
        <button key={code} type="button" aria-pressed={code === locale} lang={code}
          onClick={() => router.replace(path.replace(/^\/(uz|ru)/, `/${code}`) + window.location.search)}
          className={`min-h-8 rounded-full px-2.5 text-xs font-bold uppercase ${code === locale ? 'bg-emerald-800 text-white' : light ? 'text-mint-100' : 'text-emerald-900'}`}>
          {code}
        </button>
      ))}
    </div>
  );
}
