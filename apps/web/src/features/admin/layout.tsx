'use client';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { RequireAuth } from '@/features/auth/require-auth';

export function AdminLayout({ children }: { children: ReactNode }) {
  const t = useTranslations();
  return (
    <RequireAuth roles={['admin']}>
      <DashboardShell
        label={t('nav.adminPanel')}
        links={[
          ['/admin', t('admin.overview')],
          ['/admin/bookings', t('admin.bookings')],
          ['/admin/users', t('admin.users')],
          ['/admin/applications', t('admin.applications')],
          ['/admin/catalog', t('admin.catalog')],
          ['/admin/complaints', t('admin.complaints')],
          ['/admin/messages', t('admin.messages')],
          ['/admin/announcements', t('admin.announcements')],
          ['/admin/settings', t('admin.settings')],
          ['/admin/audit', t('admin.audit')],
        ]}
      >
        {children}
      </DashboardShell>
    </RequireAuth>
  );
}
