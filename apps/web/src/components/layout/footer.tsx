'use client';
import { Mail, Phone, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { useCatalog } from '@/lib/catalog';
import { Logo } from './logo';

export function Footer() {
  const t = useTranslations('footer');
  const shell = useTranslations('shell');
  const nav = useTranslations('nav');
  const legal = useTranslations('legal');
  const contact = useCatalog().data?.contact;
  const columns = [
    { title: t('company'), links: [['/about', nav('about')], ['/how-it-works', nav('how')], ['/contact', nav('contact')]] },
    { title: nav('services'), links: [['/services', nav('services')], ['/pricing', nav('pricing')], ['/book', nav('book')]] },
    { title: t('support'), links: [['/faq', nav('faq')], ['/privacy', legal('privacyTitle')], ['/terms', legal('termsTitle')]] },
  ];
  const item = 'inline-flex min-h-11 min-w-11 items-center gap-2 text-sm text-mint-100 underline-offset-4 hover:underline';
  return (
    <footer className="bg-emerald-950 pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-mint-100 lg:pb-[env(safe-area-inset-bottom)]">
      <div className="container-page grid gap-10 py-14 lg:grid-cols-[1.5fr_2fr]">
        <div className="space-y-4">
          <Logo light />
          <p className="max-w-sm text-2xl font-extrabold leading-snug tracking-tight text-white">{shell('tagline')}</p>
          {contact && (
            <ul>
              <li><a className={item} href={`tel:${contact.phone.replace(/\s/g, '')}`}><Phone className="size-4 text-gold-400" aria-hidden />{contact.phone}</a></li>
              <li><a className={item} href={`mailto:${contact.email}`}><Mail className="size-4 text-gold-400" aria-hidden />{contact.email}</a></li>
              {contact.telegram && <li><a className={item} href={`https://t.me/${contact.telegram}`} rel="noopener noreferrer" target="_blank"><Send className="size-4 text-gold-400" aria-hidden />@{contact.telegram}</a></li>}
            </ul>
          )}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {columns.map((column) => (
            <div key={column.title}>
              <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.14em] text-gold-400">{column.title}</p>
              <ul>
                {column.links.map(([href, label]) => <li key={href}><Link href={href!} className={item}>{label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-1 py-5 text-xs text-mint-200 sm:flex-row sm:justify-between">
          <p>© 2026 SARANJOM</p>
          <p>{shell('photosNote')}</p>
        </div>
      </div>
    </footer>
  );
}
