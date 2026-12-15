'use client';
import { useQuery } from '@tanstack/react-query';
import type { ReviewRecord } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Stars } from '@/components/ui/stars';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

interface Complaint { id: string; bookingNumber: number; subject: string; status: 'open' | 'in_review' | 'resolved' | 'rejected'; adminResponse: string | null }

function MyComplaints() {
  const t = useTranslations('account');
  const admin = useTranslations('admin');
  const booking = useTranslations('booking');
  const items = useQuery({ queryKey: ['complaints'], queryFn: () => api<Complaint[]>('/complaints') }).data;
  if (!items?.length) return null;
  const status = { open: admin('open'), in_review: admin('inReview'), resolved: admin('resolved'), rejected: admin('rejected') };
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg">{t('myComplaints')}</h2>
      <ul className="grid gap-3 xl:grid-cols-2">
        {items.map((c) => (
          <li key={c.id} className="card">
            <div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{c.subject}</p><span className="chip bg-mint-100">{status[c.status]}</span></div>
            <p className="text-sm text-muted">{booking('number', { number: c.bookingNumber })}</p>
            {c.adminResponse && <p className="mt-2 text-sm"><strong>{t('response')}:</strong> {c.adminResponse}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MyReviews() {
  const t = useTranslations('cust');
  const booking = useTranslations('booking');
  const { date } = useFormat();
  const query = useQuery({ queryKey: ['my-reviews'], queryFn: () => api<ReviewRecord[]>('/reviews/mine') });
  return (
    <>
      <PageHeader title={t('reviewsTitle')} />
      <Query query={query}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noReviews')} hint={t('noReviewsHint')} /> : (
            <ul className="grid gap-3 xl:grid-cols-2">
              {items.map((r) => (
                <li key={r.id} className="card space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars value={r.rating} />
                    <time className="text-sm text-muted">{date(r.createdAt)}</time>
                  </div>
                  {r.comment && <p className="break-words">{r.comment}</p>}
                  <p className="text-sm text-muted">
                    {r.cleanerName} · <Link href={`/account/booking/?id=${r.bookingId}`} className="inline-flex min-h-10 items-center font-bold text-emerald-700 underline">{booking('number', { number: r.number })}</Link>
                  </p>
                  <p><span className={`chip ${r.isFeatured ? 'bg-emerald-800 text-white' : r.publishConsent ? 'bg-mint-100 text-emerald-900' : 'bg-sand text-muted'}`}>
                    {t(r.isFeatured ? 'featured' : r.publishConsent ? 'consentGiven' : 'consentNone')}
                  </span></p>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <MyComplaints />
    </>
  );
}
