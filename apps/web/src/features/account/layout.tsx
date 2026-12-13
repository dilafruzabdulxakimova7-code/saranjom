'use client';
import { Bell, CalendarPlus, ClipboardList, CreditCard, Heart, LayoutDashboard, MapPin, MessageSquare, ShieldCheck, Sparkles, Star, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/features/auth/auth-provider';
import { RequireAuth } from '@/features/auth/require-auth';
import { useUnreadMessages } from '@/features/notifications/use-unread';

export function AccountLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('menu');
  const { profile } = useAuth();
  const unreadMessages = useUnreadMessages();
  return (
    <RequireAuth>
      <AppShell
        area={t('customerArea')}
        home="/account"
        groups={[
          {
            items: [
              { href: '/account', label: t('dashboard'), short: t('tabHome'), Icon: LayoutDashboard, tab: true },
              { href: '/account/bookings', label: t('orders'), short: t('tabOrders'), Icon: ClipboardList, tab: true, also: ['/account/booking'] },
              { href: '/book', label: t('newOrder'), short: t('tabNew'), Icon: CalendarPlus, tab: true },
              { href: '/account/messages', label: t('messages'), Icon: MessageSquare, tab: true, badge: unreadMessages },
              { href: '/account/favorites', label: t('favorites'), Icon: Heart },
              { href: '/account/addresses', label: t('addresses'), Icon: MapPin },
            ],
          },
          {
            title: t('groupAccount'),
            items: [
              { href: '/account/reviews', label: t('reviews'), Icon: Star },
              { href: '/account/payments', label: t('payments'), Icon: CreditCard },
              { href: '/account/notifications', label: t('notifications'), Icon: Bell },
              { href: '/account/profile', label: t('profile'), Icon: UserRound },
              { href: '/account/security', label: t('security'), Icon: ShieldCheck },
              ...(profile?.role === 'customer' ? [{ href: '/account/become-cleaner', label: t('becomeCleaner'), Icon: Sparkles }] : []),
            ],
          },
        ]}
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
