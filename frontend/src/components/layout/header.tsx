'use client';
import { Bell, LayoutDashboard, Menu } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { Sheet } from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/auth-provider';
import { useUnread } from '@/features/notifications/use-unread';
import { LocaleSwitcher } from './locale-switcher';
import { Logo } from './logo';

const PRIMARY = [['/services', 'services'], ['/pricing', 'pricing'], ['/how-it-works', 'how'], ['/about', 'about']] as const;
const EXTRA = [['/faq', 'faq'], ['/contact', 'contact']] as const;

/** Where "my cabinet" leads for the signed-in role. */
export function useCabinet() {
  const t = useTranslations('nav');
  const { profile } = useAuth();
  if (profile?.role === 'admin') return { href: '/admin', label: t('adminPanel') };
  if (profile?.role === 'cleaner') return { href: '/cleaner', label: t('cleanerPanel') };
  return { href: '/account', label: t('account') };
}

export function Header() {
  const t = useTranslations('nav');
  const { status, signOut } = useAuth();
  const navigate = useNavigate();
  const cabinet = useCabinet();
  const unread = useUnread().data ?? 0;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname().replace(/^\/(uz|ru)/, '').replace(/\/$/, '');

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const logout = () => void signOut().then(() => navigate.push('/'));

  return (
    <header className={`sticky top-0 z-30 border-b bg-cream/90 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-[border-color,box-shadow] duration-200 ${scrolled ? 'border-line shadow-xs' : 'border-transparent'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-40 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">{t('skip')}</a>
      <div className="container-page flex h-16 items-center justify-between gap-3 lg:h-[4.5rem]">
        <Link href="/" aria-label="SARANJOM" className="inline-flex min-h-11 shrink-0 items-center"><Logo /></Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {PRIMARY.map(([href, key]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}
              className="btn btn-ghost !px-3.5 !font-semibold aria-[current=page]:bg-mint-100">
              {t(key)}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {status === 'user' && (
            <Link href="/account/notifications" className="btn btn-ghost btn-icon relative" aria-label={`${t('notifications')}: ${unread}`}>
              <Bell className="size-5" aria-hidden />
              {unread > 0 && <span className="absolute right-1 top-1 min-w-4.5 rounded-full bg-gold-400 px-1 text-[10px] font-extrabold leading-4.5 text-emerald-950">{unread > 99 ? '99+' : unread}</span>}
            </Link>
          )}
          <span className="hidden sm:block"><LocaleSwitcher /></span>
          <div className="hidden items-center gap-2 lg:flex">
            {status === 'guest' && (
              <>
                <Link href="/login" className="btn btn-ghost">{t('login')}</Link>
                <Link href="/register" className="btn btn-primary">{t('register')}</Link>
              </>
            )}
            {status === 'user' && (
              <>
                <button type="button" className="btn btn-ghost" onClick={logout}>{t('logout')}</button>
                <Link href={cabinet.href} className="btn btn-primary"><LayoutDashboard className="size-4" aria-hidden />{cabinet.label}</Link>
              </>
            )}
          </div>
          <button type="button" className="btn btn-ghost btn-icon lg:hidden" aria-haspopup="dialog" aria-expanded={open} aria-label={t('menu')} onClick={() => setOpen(true)}>
            <Menu className="size-6" aria-hidden />
          </button>
        </div>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('menu')}>
        <nav className="grid gap-1">
          {[...PRIMARY, ...EXTRA].map(([href, key]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="btn btn-ghost btn-lg !justify-start">{t(key)}</Link>
          ))}
        </nav>
        <div className="mt-4 grid gap-2 border-t border-line pt-4">
          {status === 'guest' && (
            <>
              <Link href="/login" className="btn btn-outline btn-lg">{t('login')}</Link>
              <Link href="/register" className="btn btn-primary btn-lg">{t('register')}</Link>
            </>
          )}
          {status === 'user' && (
            <>
              <Link href={cabinet.href} className="btn btn-primary btn-lg">{cabinet.label}</Link>
              <button type="button" className="btn btn-outline btn-lg" onClick={logout}>{t('logout')}</button>
            </>
          )}
          <div className="flex justify-center pt-2"><LocaleSwitcher /></div>
        </div>
      </Sheet>
    </header>
  );
}
