'use client';
import { Bell, BriefcaseBusiness, CalendarDays, FileText, Inbox, LayoutDashboard, MapPin, MessageSquare, ShieldCheck, Sparkles, Star, UserRound, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';
import { useUnreadMessages } from '@/features/notifications/use-unread';

export function CleanerLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('menu');
  const unreadMessages = useUnreadMessages();
  return (
    <RequireAuth roles={['cleaner']}>
      <AppShell
        area={t('cleanerArea')}
        home="/cleaner"
        groups={[
          {
            items: [
              { href: '/cleaner', label: t('dashboard'), short: t('tabHome'), Icon: LayoutDashboard, tab: true },
              { href: '/cleaner/offers', label: t('offers'), short: t('tabOffers'), Icon: Inbox, tab: true },
              { href: '/cleaner/jobs', label: t('jobs'), Icon: BriefcaseBusiness, tab: true, also: ['/cleaner/job'] },
              { href: '/cleaner/messages', label: t('messages'), Icon: MessageSquare, tab: true, badge: unreadMessages },
              { href: '/cleaner/schedule', label: t('schedule'), Icon: CalendarDays },
            ],
          },
          {
            title: t('groupWork'),
            items: [
              { href: '/cleaner/areas', label: t('areas'), Icon: MapPin },
              { href: '/cleaner/services', label: t('serviceTypes'), Icon: Sparkles },
              { href: '/cleaner/earnings', label: t('earnings'), Icon: Wallet },
              { href: '/cleaner/ratings', label: t('ratings'), Icon: Star },
              { href: '/cleaner/documents', label: t('documents'), Icon: FileText },
            ],
          },
          {
            title: t('groupAccount'),
            items: [
              { href: '/cleaner/notifications', label: t('notifications'), Icon: Bell },
              { href: '/cleaner/profile', label: t('profile'), Icon: UserRound },
              { href: '/cleaner/security', label: t('security'), Icon: ShieldCheck },
            ],
          },
        ]}
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
