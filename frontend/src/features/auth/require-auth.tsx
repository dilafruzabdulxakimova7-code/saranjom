'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import type { Role } from '@saranjom/shared';
import { type ReactNode, Suspense, useEffect } from 'react';
import { Link, useNavigate } from '@/components/link';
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
  const menu = useTranslations('menu');
  const common = useTranslations('notFound');

  useEffect(() => {
    if (status === 'guest') navigate.replace(`/login?next=${encodeURIComponent(query ? `${path}?${query}` : path)}`);
  }, [status, navigate, path, query]);

  // Outside the cabinet shell there is no landmark or navigation, so these states bring their own.
  const alone = (content: ReactNode, home?: { href: string; label: string }) => (
    <main id="main" className="container-page max-w-xl space-y-4 py-16">
      {content}
      {home && <Link href={home.href} className="btn btn-outline">{home.label}</Link>}
    </main>
  );

  if (status !== 'user') return alone(<Loading />);
  if (!profile) return alone(<><Loading /><ErrorState error={{ code: 'network' }} onRetry={() => void refreshProfile()} /></>);
  if (profile.is_blocked) return alone(<Alert>{t('blocked')}</Alert>, { href: '/', label: common('home') });
  if (roles && !roles.includes(profile.role)) {
    const own = { customer: { href: '/account', label: menu('customerArea') }, cleaner: { href: '/cleaner', label: menu('cleanerArea') }, admin: { href: '/admin', label: menu('adminArea') } }[profile.role];
    return alone(<Alert>{t('forbidden')}</Alert>, own);
  }
  return <>{children}</>;
}

export function RequireAuth(props: { roles?: Role[]; children: ReactNode }) {
  return <Suspense fallback={<main id="main"><Loading /></main>}><Guard {...props} /></Suspense>;
}
