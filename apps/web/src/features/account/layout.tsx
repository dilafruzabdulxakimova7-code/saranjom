'use client';
import { Bell, CalendarPlus, ClipboardList, MapPin, Sparkles, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';

export function AccountLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('menu');
  return (
    <RequireAuth>
      <AppShell
        area={t('customerArea')}
        home="/account"
        groups={[
          {
            items: [
              { href: '/account', label: t('orders'), Icon: ClipboardList, tab: true, also: ['/account/booking'] },
              { href: '/book', label: t('newOrder'), Icon: CalendarPlus, tab: true },
            ],
          },
          {
            title: t('groupAccount'),
            items: [
              { href: '/account/profile', label: t('profile'), Icon: UserRound, tab: true },
              { href: '/account/notifications', label: t('notifications'), Icon: Bell, tab: true },
              { href: '/account/become-cleaner', label: t('becomeCleaner'), Icon: Sparkles },
              { href: '/account/addresses', label: t('addresses'), Icon: MapPin },
            ].filter((item) => item.href !== '/account/addresses'),
          },
        ]}
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
