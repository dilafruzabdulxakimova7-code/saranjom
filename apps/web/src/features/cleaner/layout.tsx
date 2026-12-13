'use client';
import { Briefcase, Settings, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';

export function CleanerLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('menu');
  return (
    <RequireAuth roles={['cleaner']}>
      <AppShell
        area={t('cleanerArea')}
        home="/cleaner"
        groups={[
          {
            items: [
              { href: '/cleaner', label: t('jobs'), Icon: Briefcase, tab: true, also: ['/cleaner/job'] },
              { href: '/cleaner/earnings', label: t('earnings'), Icon: Wallet, tab: true },
              { href: '/cleaner/profile', label: t('profile'), Icon: Settings, tab: true },
            ],
          },
        ]}
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
