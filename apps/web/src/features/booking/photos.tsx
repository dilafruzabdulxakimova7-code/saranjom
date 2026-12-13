'use client';
import type { BookingDetail, PhotoKind } from '@saranjom/shared';
import { Camera } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { compressImage } from './compress';
import { useBookingAction } from './use-booking';

function Group({ booking, kind, canAdd }: { booking: BookingDetail; kind: PhotoKind; canAdd: boolean }) {
  const t = useTranslations('booking');
  const photos = booking.photos.filter((p) => p.kind === kind);
  const upload = useBookingAction<File>(booking.id, async (file) => {
    const form = new FormData();
    form.append('file', await compressImage(file), 'photo.jpg');
    await api(`/cleaner/jobs/${booking.id}/photos/${kind}`, { method: 'POST', form });
  });
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold">{t(kind)}</h3>
      {photos.length === 0 && !canAdd && <p className="text-sm text-muted">{t('noPhotos')}</p>}
      <ul className="grid grid-cols-3 gap-2">
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <a href={photo.url} target="_blank" rel="noreferrer">
              {/* Signed, short-lived storage URL: the Next image optimiser cannot be used. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={t('photoAlt', { kind: t(kind), index: i + 1 })} className="aspect-square w-full rounded-xl object-cover" loading="lazy" />
            </a>
          </li>
        ))}
      </ul>
      {canAdd && (
        <label className={`btn btn-outline mt-2 cursor-pointer focus-within:outline-2 focus-within:outline-gold-400 ${upload.isPending ? 'pointer-events-none opacity-55' : ''}`}>
          <Camera className="size-4" aria-hidden />
          {upload.isPending ? t('uploading') : `${t('addPhoto')}: ${t(kind)}`}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" disabled={upload.isPending}
            onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ''; }} />
        </label>
      )}
      <div className="mt-2"><ErrorAlert error={upload.error} /></div>
    </section>
  );
}

export function Photos({ booking, isCleaner }: { booking: BookingDetail; isCleaner: boolean }) {
  return (
    <div className="card grid gap-4 sm:grid-cols-2">
      <Group booking={booking} kind="before" canAdd={isCleaner && ['accepted', 'in_progress'].includes(booking.status)} />
      <Group booking={booking} kind="after" canAdd={isCleaner && booking.status === 'in_progress'} />
    </div>
  );
}
