'use client';
import { CalendarPlus, House, LayoutGrid, Tag, UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { useAuth } from '@/features/auth/auth-provider';
import { useCabinet } from './header';

/** Phone-only bottom navigation for the public site: the booking action sits under the thumb. */
export function SiteTabbar() {
  const t = useTranslations('shell');
  const nav = useTranslations('nav');
  const { status } = useAuth();
  const cabinet = useCabinet();
  const path = usePathname().replace(/^\/(uz|ru)/, '').replace(/\/$/, '');
  // The booking flow has its own bottom action bar.
  if (path === '/book') return null;

  const items = [
    { href: '/', label: t('homeTab'), Icon: House },
    { href: '/services', label: nav('services'), Icon: LayoutGrid },
    { href: '/book', label: t('bookTab'), Icon: CalendarPlus, main: true },
    { href: '/pricing', label: nav('pricing'), Icon: Tag },
    { href: status === 'user' ? cabinet.href : '/login', label: status === 'user' ? t('cabinetTab') : nav('login'), Icon: UserRound },
  ];
  return (
    <nav aria-label={nav('menu')} className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {items.map(({ href, label, Icon, main }) => {
          const active = (path || '/') === href;
          return (
            <li key={label}>
              <Link href={href} aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-bold transition-transform active:scale-95 ${active ? 'text-emerald-900' : 'text-muted'}`}>
                <span className={`grid h-7 w-12 place-items-center rounded-full ${main ? 'bg-emerald-900 text-white' : active ? 'bg-mint-100' : ''}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
