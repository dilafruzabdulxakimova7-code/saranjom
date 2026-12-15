'use client';
import type { Booking } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/components/link';
import { useFormat, useLocalized } from '@/lib/format';
import { StatusBadge } from './status-badge';

export function BookingCard({ booking, href, earning, children }: { booking: Booking; href?: string; earning?: number | null; children?: ReactNode }) {
  const t = useTranslations('booking');
  const name = useLocalized();
  const { money, dateTime } = useFormat();
  const body = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base">{name(booking, 'serviceName')}</h3>
        <StatusBadge status={booking.status} />
      </div>
      <p className="mt-1 text-sm text-muted">{t('number', { number: booking.number })} · {name(booking, 'areaName')} · {t('size', { rooms: booking.rooms, bathrooms: booking.bathrooms })}</p>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
        <span className="font-semibold">{dateTime(booking.scheduledAt)}</span>
        <span className="font-extrabold text-emerald-800">{earning != null ? `${t('earning')}: ${money(earning)}` : money(booking.priceTotal)}</span>
      </div>
    </>
  );
  return (
    <li className="card">
      {href ? <Link href={href} className="block">{body}</Link> : body}
      {children}
    </li>
  );
}
