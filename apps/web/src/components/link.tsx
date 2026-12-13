'use client';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { type ComponentProps, useCallback } from 'react';

/** Internal links are written without the language prefix; it is added here. */
export function Link({ href, ...props }: Omit<ComponentProps<typeof NextLink>, 'href'> & { href: string }) {
  const locale = useLocale();
  return <NextLink href={`/${locale}${href === '/' ? '' : href}`} {...props} />;
}

export function useNavigate() {
  const router = useRouter();
  const locale = useLocale();
  return {
    push: useCallback((href: string) => router.push(`/${locale}${href}`), [router, locale]),
    replace: useCallback((href: string) => router.replace(`/${locale}${href}`), [router, locale]),
  };
}
