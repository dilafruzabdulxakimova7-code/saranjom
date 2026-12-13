'use client';
import { Bell, Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { useAuth } from '@/features/auth/auth-provider';
import { useUnread } from '@/features/notifications/use-unread';
import { LocaleSwitcher } from './locale-switcher';
import { Logo } from './logo';

const PUBLIC_LINKS = [['/services', 'services'], ['/pricing', 'pricing'], ['/how-it-works', 'how'], ['/about', 'about'], ['/faq', 'faq'], ['/contact', 'contact']] as const;

export function Header() {
  const t = useTranslations('nav');
  const { status, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const unread = useUnread().data ?? 0;
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);

  const home = profile?.role === 'admin' ? ['/admin', t('adminPanel')] : profile?.role === 'cleaner' ? ['/cleaner', t('cleanerPanel')] : ['/account', t('account')];
  const account = status === 'user' && (
    <>
      {profile?.role !== 'customer' && profile && <Link href="/account" className="btn btn-ghost">{t('account')}</Link>}
      <Link href={home[0]!} className="btn btn-outline">{home[1]}</Link>
      <button type="button" className="btn btn-ghost" onClick={() => void signOut().then(() => navigate.push('/'))}>{t('logout')}</button>
    </>
  );
  const guest = status === 'guest' && (
    <>
      <Link href="/login" className="btn btn-ghost">{t('login')}</Link>
      <Link href="/register" className="btn btn-outline">{t('register')}</Link>
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/92 pt-[env(safe-area-inset-top)] backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-40 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">{t('skip')}</a>
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <Link href="/" aria-label="SARANJOM" className="shrink-0"><Logo /></Link>
        <nav className="hidden items-center gap-1 xl:flex">
          {PUBLIC_LINKS.slice(0, 3).map(([href, key]) => <Link key={href} href={href} className="btn btn-ghost !px-3">{t(key)}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          {status === 'user' && (
            <Link href="/account/notifications" className="btn btn-ghost relative !px-2.5" aria-label={`${t('account')}: ${unread}`}>
              <Bell className="size-5" aria-hidden />
              {unread > 0 && <span className="absolute right-0.5 top-1 min-w-5 rounded-full bg-gold-400 px-1 text-[11px] font-bold text-emerald-950">{unread > 99 ? '99+' : unread}</span>}
            </Link>
          )}
          <span className="hidden sm:block"><LocaleSwitcher /></span>
          <div className="hidden items-center gap-2 lg:flex">{account}{guest}</div>
          <button type="button" className="btn btn-ghost !px-2.5 lg:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? t('menu') : t('menu')} onClick={() => setOpen((v) => !v)}>
            {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" className="container-page flex max-h-[75dvh] flex-col items-stretch gap-1 overflow-y-auto pb-4 lg:hidden">
          <Link href="/book" className="btn btn-primary">{t('book')}</Link>
          {PUBLIC_LINKS.map(([href, key]) => <Link key={href} href={href} className="btn btn-ghost !justify-start">{t(key)}</Link>)}
          <hr className="my-2 border-line" />
          {account}
          {guest}
          <div className="pt-2 sm:hidden"><LocaleSwitcher /></div>
        </nav>
      )}
    </header>
  );
}
