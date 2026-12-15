'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

/** "Good morning, Aziz". The part of day is read after mount, so the static page stays valid. */
export function useGreeting(fullName?: string): string {
  const t = useTranslations('cab');
  const [part, setPart] = useState<'morning' | 'afternoon' | 'evening'>('afternoon');
  useEffect(() => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tashkent' }).format(new Date()));
    setPart(hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening');
  }, []);
  const first = fullName?.trim().split(/\s+/)[0];
  return first ? `${t(part)}, ${first}` : t(part);
}
