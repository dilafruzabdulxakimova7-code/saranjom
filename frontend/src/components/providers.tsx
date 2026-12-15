'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Locale } from '@saranjom/shared';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/features/auth/auth-provider';
import { LiveUpdates } from '@/features/notifications/live';
import { Pwa } from '@/features/pwa/pwa';
import { ApiError } from '@/lib/api';
import { MESSAGES } from '@/lib/i18n';

export function Providers({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            // Retrying a 4xx answer cannot help.
            retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
          },
        },
      }),
  );
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Asia/Tashkent">
      <QueryClientProvider client={client}>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
          <LiveUpdates />
          <Pwa />
        </AuthProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
}
