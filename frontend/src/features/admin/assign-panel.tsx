'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { Query } from '@/components/ui/query';
import { useBookingAction } from '@/features/booking/use-booking';
import { api } from '@/lib/api';

interface Candidate { id: string; fullName: string; phone: string | null; ratingAvg: number; ratingCount: number; isAvailable: boolean; inSchedule: boolean; hasConflict: boolean }

export function AssignPanel({ bookingId, currentId }: { bookingId: string; currentId: string | null }) {
  const t = useTranslations('admin');
  const query = useQuery({ queryKey: ['candidates', bookingId], queryFn: () => api<Candidate[]>(`/admin/bookings/${bookingId}/candidates`) });
  const assign = useBookingAction<string>(bookingId, (cleanerId) => api(`/admin/bookings/${bookingId}/assign`, { method: 'POST', body: { cleanerId } }));
  return (
    <section className="card">
      <h2 className="mb-3 text-lg">{t('assign')}</h2>
      <ErrorAlert error={assign.error} />
      <Query query={query} rows={1}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noCandidates')} /> : (
            <ul className="divide-y divide-line">
              {items.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <Avatar name={c.fullName} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.fullName} <span className="text-sm text-muted">★ {c.ratingAvg} ({c.ratingCount})</span></p>
                    <p className="flex flex-wrap gap-1.5">
                      <span className={`chip ${c.inSchedule ? 'bg-mint-100 text-emerald-800' : 'bg-gold-200 text-gold-700'}`}>{c.inSchedule ? t('inSchedule') : t('outSchedule')}</span>
                      {c.hasConflict && <span className="chip bg-red-50 text-danger">{t('hasConflict')}</span>}
                      {!c.isAvailable && <span className="chip bg-gold-200 text-gold-700">{t('unavailable')}</span>}
                    </p>
                  </div>
                  <Button variant="outline" disabled={c.hasConflict || c.id === currentId || assign.isPending} onClick={() => assign.mutate(c.id)}>{t('assignAction')}</Button>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
    </section>
  );
}
