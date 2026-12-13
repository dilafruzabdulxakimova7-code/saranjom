'use client';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { RequireAuth } from '@/features/auth/require-auth';

export function CleanerLayout({ children }: { children: ReactNode }) {
  const t = useTranslations();
  return (
    <RequireAuth roles={['cleaner']}>
      <DashboardShell
        label={t('nav.cleanerPanel')}
        links={[
          ['/cleaner', t('cleaner.jobs')],
          ['/cleaner/profile', t('cleaner.profile')],
          ['/cleaner/earnings', t('cleaner.earnings')],
        ]}
      >
        {children}
      </DashboardShell>
    </RequireAuth>
  );
}
