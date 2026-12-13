'use client';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { useCatalog } from '@/lib/catalog';
import { Logo } from './logo';

export function Footer() {
  const t = useTranslations('footer');
  const nav = useTranslations('nav');
  const legal = useTranslations('legal');
  const contact = useCatalog().data?.contact;
  const columns = [
    { title: t('company'), links: [['/about', nav('about')], ['/services', nav('services')], ['/pricing', nav('pricing')]] },
    { title: t('support'), links: [['/faq', nav('faq')], ['/how-it-works', nav('how')], ['/contact', nav('contact')]] },
    { title: t('legal'), links: [['/privacy', legal('privacyTitle')], ['/terms', legal('termsTitle')]] },
  ];
  return (
    <footer className="mt-16 bg-emerald-950 pb-[env(safe-area-inset-bottom)] text-mint-100">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo light />
          <p className="text-sm text-mint-200">{t('tagline')}</p>
          {contact && <p className="text-sm"><a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="underline-offset-4 hover:underline">{contact.phone}</a></p>}
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <p className="mb-2 text-sm font-bold text-gold-200">{column.title}</p>
            <ul>
              {column.links.map(([href, label]) => (
                <li key={href}><Link href={href!} className="inline-block py-1.5 text-sm hover:underline">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="border-t border-white/10 py-4 text-center text-xs text-mint-200">© 2026 SARANJOM</p>
    </footer>
  );
}
