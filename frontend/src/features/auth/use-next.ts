'use client';
import { useSearchParams } from 'next/navigation';
import { safeNext } from './next-path';

export function useNext() {
  const raw = useSearchParams().get('next');
  const next = safeNext(raw);
  return { next, hasNext: !!raw, query: raw ? `?next=${encodeURIComponent(next)}` : '' };
}
