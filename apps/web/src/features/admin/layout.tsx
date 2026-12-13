'use client';
import { AlertTriangle, BarChart3, ClipboardList, Mail, Megaphone, ScrollText, Settings, Tags, UserCheck, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';

export function AdminLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('menu');
  return (
    <RequireAuth roles={['admin']}>
      <AppShell
        area={t('adminArea')}
        home="/admin"
        groups={[
          {
            items: [
              { href: '/admin', label: t('dashboard'), Icon: BarChart3, tab: true },
              { href: '/admin/bookings', label: t('allOrders'), Icon: ClipboardList, tab: true, also: ['/admin/booking'] },
              { href: '/admin/users', label: t('customers'), Icon: Users, tab: true },
              { href: '/admin/applications', label: t('applications'), Icon: UserCheck },
              { href: '/admin/catalog', label: t('services'), Icon: Tags },
              { href: '/admin/complaints', label: t('complaints'), Icon: AlertTriangle, tab: true },
              { href: '/admin/messages', label: t('inbox'), Icon: Mail },
              { href: '/admin/announcements', label: t('announcements'), Icon: Megaphone },
              { href: '/admin/settings', label: t('settings'), Icon: Settings },
              { href: '/admin/audit', label: t('audit'), Icon: ScrollText },
            ],
          },
        ]}
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
