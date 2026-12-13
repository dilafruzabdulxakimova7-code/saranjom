'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import type { Role } from '@saranjom/shared';
import { type ReactNode, Suspense, useEffect } from 'react';
import { useNavigate } from '@/components/link';
import { Alert, ErrorState, Loading } from '@/components/ui/feedback';
import { useTranslations } from 'next-intl';
import { useAuth } from './auth-provider';

/** A convenience for the user only: every permission is enforced by the API and RLS. */
function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { status, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const path = usePathname().replace(/^\/(uz|ru)/, '').replace(/\/$/, '');
  const query = useSearchParams().toString();
  const t = useTranslations('errors');

  useEffect(() => {
    if (status === 'guest') navigate.replace(`/login?next=${encodeURIComponent(query ? `${path}?${query}` : path)}`);
  }, [status, navigate, path, query]);

  if (status !== 'user') return <Loading />;
  if (!profile) return <><Loading /><ErrorState error={{ code: 'network' }} onRetry={() => void refreshProfile()} /></>;
  if (profile.is_blocked) return <Alert>{t('blocked')}</Alert>;
  if (roles && !roles.includes(profile.role)) return <Alert>{t('forbidden')}</Alert>;
  return <>{children}</>;
}

export function RequireAuth(props: { roles?: Role[]; children: ReactNode }) {
  return <Suspense fallback={<Loading />}><Guard {...props} /></Suspense>;
}
