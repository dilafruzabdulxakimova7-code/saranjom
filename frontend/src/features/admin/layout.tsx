'use client';
import { AlertTriangle, BarChart3, Bell, ClipboardList, CreditCard, LayoutDashboard, Mail, MapPin, Megaphone, MessageSquare, ScrollText, Settings, ShieldCheck, Sparkles, Star, Tags, UserCheck, UserCog, UserRound, UserRoundCheck, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';
import { useAdminDashboard } from './analytics';

function Shell({ children }: { children: ReactNode }) {
  const t = useTranslations('menu');
  const panel = useTranslations('panel');
  // The same figures the dashboard shows, as counters on the queues that need a decision.
  const totals = useAdminDashboard().data?.totals;
  return (
    <AppShell
      area={t('adminArea')}
      home="/admin"
      groups={[
        {
          items: [
            { href: '/admin', label: t('dashboard'), short: t('tabHome'), Icon: LayoutDashboard, tab: true },
            { href: '/admin/bookings', label: t('allOrders'), Icon: ClipboardList, tab: true, also: ['/admin/booking'] },
            { href: '/admin/analytics', label: t('analytics'), Icon: BarChart3 },
          ],
        },
        {
          title: t('groupPeople'),
          items: [
            { href: '/admin/customers', label: t('customers'), Icon: Users },
            { href: '/admin/cleaners', label: t('cleaners'), Icon: UserRoundCheck },
            { href: '/admin/applications', label: t('applications'), Icon: UserCheck, tab: true, badge: totals?.pendingApplications },
            { href: '/admin/users', label: panel('usersTitle'), Icon: UserCog },
          ],
        },
        {
          title: t('groupCatalog'),
          items: [
            { href: '/admin/catalog', label: t('services'), Icon: Sparkles },
            { href: '/admin/pricing', label: t('pricing'), Icon: Tags },
            { href: '/admin/areas', label: t('areas'), Icon: MapPin },
          ],
        },
        {
          title: t('groupControl'),
          items: [
            { href: '/admin/payments', label: t('payments'), Icon: CreditCard },
            { href: '/admin/complaints', label: t('complaints'), Icon: AlertTriangle, tab: true, badge: totals?.openComplaints },
            { href: '/admin/reviews', label: t('ratingsAdmin'), Icon: Star },
            { href: '/admin/chats', label: t('chats'), Icon: MessageSquare },
            { href: '/admin/messages', label: t('inbox'), Icon: Mail },
            { href: '/admin/announcements', label: t('announcements'), Icon: Megaphone },
          ],
        },
        {
          title: t('groupSystem'),
          items: [
            { href: '/admin/notifications', label: t('notifications'), Icon: Bell },
            { href: '/admin/audit', label: t('audit'), Icon: ScrollText },
            { href: '/admin/settings', label: t('settings'), Icon: Settings },
            { href: '/admin/profile', label: t('profile'), Icon: UserRound },
            { href: '/admin/security', label: t('security'), Icon: ShieldCheck },
          ],
        },
      ]}
    >
      {children}
    </AppShell>
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={['admin']}>
      <Shell>{children}</Shell>
    </RequireAuth>
  );
}
