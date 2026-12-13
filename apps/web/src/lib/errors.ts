'use client';
import { useTranslations } from 'next-intl';
import { ApiError } from './api';
import uz from '@/messages/uz';

type ErrorKey = keyof typeof uz.errors;
const known = (code: string): code is ErrorKey => code in uz.errors;

/** Turns an API or Supabase Auth error into a translated sentence. */
export function useErrorText() {
  const t = useTranslations('errors');
  return (error: unknown): string => {
    const code = error instanceof ApiError ? error.code : ((error as { code?: string } | null)?.code ?? 'unknown');
    if (known(code)) return t(code);
    if ((error as { name?: string } | null)?.name === 'AuthRetryableFetchError') return t('network');
    return t('unknown');
  };
}
