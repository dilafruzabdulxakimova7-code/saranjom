'use client';
import { Bell, ChevronRight, Ellipsis, ExternalLink, LogOut, type LucideIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { Sheet } from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/auth-provider';
import { useUnread } from '@/features/notifications/use-unread';
import { LocaleSwitcher } from './locale-switcher';
import { Logo } from './logo';

export interface NavItem {
  href: string;
  label: string;
  /** A shorter name for the phone tab bar. */
  short?: string;
  Icon: LucideIcon;
  /** Shown in the phone tab bar (at most four). */
  tab?: boolean;
  badge?: number;
  /** Other paths that belong to this item (detail pages). */
  also?: string[];
}
export interface NavGroup {
  title?: string;
  items: NavItem[];
}

const clean = (path: string) => path.replace(/^\/(uz|ru)/, '').replace(/\/$/, '') || '/';

function NavLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  return (
    <Link href={item.href} onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${active ? 'bg-emerald-900 text-white' : 'text-emerald-900 hover:bg-mint-100'}`}>
      <item.Icon className="size-4.5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {!!item.badge && <span className="min-w-5 rounded-full bg-gold-400 px-1.5 text-center text-[11px] font-extrabold text-emerald-950">{item.badge}</span>}
    </Link>
  );
}

/** The frame of every signed-in area: sidebar on wide screens, tab bar and sheet on phones. */
export function AppShell({ area, home, groups, children }: { area: string; home: string; groups: NavGroup[]; children: ReactNode }) {
  const t = useTranslations('shell');
  const nav = useTranslations('nav');
  const path = clean(usePathname());
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const unread = useUnread().data ?? 0;
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);

  const all = groups.flatMap((g) => g.items);
  const isActive = (item: NavItem) => path === item.href || !!item.also?.includes(path);
  const current = all.find(isActive);
  const tabs = all.filter((i) => i.tab).slice(0, 4);
  const logout = () => void signOut().then(() => navigate.push('/'));
  const initials = (profile?.full_name ?? '').split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  const menu = (onClick?: () => void) =>
    groups.map((group, i) => (
      <div key={group.title ?? i} className="space-y-1">
        {group.title && <p className="px-3 pt-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-muted">{group.title}</p>}
        {group.items.map((item) => <NavLink key={item.href} item={item} active={isActive(item)} onClick={onClick} />)}
      </div>
    ));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white lg:flex">
        <div className="px-5 pb-2 pt-5">
          <Link href="/" aria-label="SARANJOM" className="inline-flex min-h-11 items-center"><Logo /></Link>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.14em] text-gold-600">{area}</p>
        </div>
        <nav aria-label={area} className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">{menu()}</nav>
        <div className="space-y-1 border-t border-line p-3">
          <Link href="/" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-mint-100">
            <ExternalLink className="size-4.5" aria-hidden />{t('backToSite')}
          </Link>
          <button type="button" onClick={logout} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-mint-100">
            <LogOut className="size-4.5" aria-hidden />{nav('logout')}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-cream/92 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-40 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">{nav('skip')}</a>
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <Link href="/" aria-label="SARANJOM" className="inline-flex min-h-11 min-w-11 items-center lg:hidden"><Logo compact /></Link>
            <nav aria-label={t('breadcrumbs')} className="min-w-0 flex-1">
              <ol className="flex items-center gap-1.5 text-sm">
                <li className="hidden shrink-0 sm:block"><Link href={home} className="inline-flex min-h-11 items-center font-semibold text-muted hover:underline">{area}</Link></li>
                {current && current.href !== home && (
                  <>
                    <li aria-hidden className="hidden sm:block"><ChevronRight className="size-4 text-muted-soft" /></li>
                    <li className="min-w-0 truncate font-bold text-emerald-900" aria-current="page">{current.label}</li>
                  </>
                )}
                {current?.href === home && <li className="truncate font-bold text-emerald-900 sm:hidden">{current.label}</li>}
              </ol>
            </nav>
            <span className="hidden sm:block"><LocaleSwitcher /></span>
            <Link href={home === '/account' ? '/account/notifications' : `${home}/notifications`} className="btn btn-ghost btn-icon relative" aria-label={`${nav('notifications')}: ${unread}`}>
              <Bell className="size-5" aria-hidden />
              {unread > 0 && <span className="absolute right-1 top-1 min-w-4.5 rounded-full bg-gold-400 px-1 text-[10px] font-extrabold leading-4.5 text-emerald-950">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-900 text-sm font-extrabold text-white" title={profile?.full_name} aria-hidden>{initials || '?'}</span>
          </div>
        </header>

        <main id="main" className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <nav aria-label={area} className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {tabs.map((item) => (
            <li key={item.href} className="min-w-0 flex-1">
              <Link href={item.href} aria-current={isActive(item) ? 'page' : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-bold tracking-tight min-[360px]:text-[11px] min-[360px]:tracking-normal ${isActive(item) ? 'text-emerald-900' : 'text-muted'}`}>
                <span className={`grid h-7 w-12 place-items-center rounded-full ${isActive(item) ? 'bg-mint-100' : ''}`}><item.Icon className="size-5" aria-hidden /></span>
                <span className="max-w-full truncate">{item.short ?? item.label}</span>
                {!!item.badge && <span className="absolute right-[18%] top-1.5 min-w-4.5 rounded-full bg-gold-400 px-1 text-[10px] font-extrabold leading-4.5 text-emerald-950">{item.badge}</span>}
              </Link>
            </li>
          ))}
          <li className="min-w-0 flex-1">
            <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more}
              className={`flex min-h-16 w-full flex-col items-center justify-center gap-1 text-[10px] font-bold tracking-tight min-[360px]:text-[11px] min-[360px]:tracking-normal ${current && !current.tab ? 'text-emerald-900' : 'text-muted'}`}>
              <span className={`grid h-7 w-12 place-items-center rounded-full ${current && !current.tab ? 'bg-mint-100' : ''}`}><Ellipsis className="size-5" aria-hidden /></span>
              {t('more')}
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={more} onClose={() => setMore(false)} title={area}>
        <nav aria-label={area} className="grid gap-1">{menu(() => setMore(false))}</nav>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
          <LocaleSwitcher />
          <div className="flex gap-2">
            <Link href="/" className="btn btn-outline">{t('backToSite')}</Link>
            <button type="button" className="btn btn-ghost" onClick={logout}>{nav('logout')}</button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
