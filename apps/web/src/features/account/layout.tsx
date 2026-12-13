'use client';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { RequireAuth } from '@/features/auth/require-auth';

export function AccountLayout({ children }: { children: ReactNode }) {
  const t = useTranslations();
  return (
    <RequireAuth>
      <DashboardShell
        label={t('nav.account')}
        links={[
          ['/account', t('account.bookings')],
          ['/account/profile', t('account.profile')],
          ['/account/notifications', t('account.notifications')],
          ['/account/become-cleaner', t('account.becomeCleaner')],
        ]}
      >
        {children}
      </DashboardShell>
    </RequireAuth>
  );
}
