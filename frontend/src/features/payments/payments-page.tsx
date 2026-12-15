'use client';
import { useQuery } from '@tanstack/react-query';
import type { PaymentRecord, PaymentStatus } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Pager } from '@/components/ui/pager';
import { Query } from '@/components/ui/query';
import { DataTable } from '@/components/ui/table';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';

const TONE: Record<PaymentStatus, string> = { paid: 'bg-mint-100 text-emerald-900', pending: 'bg-gold-200 text-gold-700', failed: 'bg-danger-50 text-danger', refunded: 'bg-info-50 text-info-700', cancelled: 'bg-sand text-muted' };

/** The same history for both sides: a customer sees their own payments, an admin sees every one. */
export function PaymentsPage({ admin = false }: { admin?: boolean }) {
  const t = useTranslations('cust');
  const menu = useTranslations('menu');
  const booking = useTranslations('booking');
  const status = useTranslations('payStatus');
  const { money, dateTime } = useFormat();
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['payments', page], queryFn: () => api<(PaymentRecord & { totalCount: number })[]>(`/payments?page=${page}`) });
  return (
    <>
      <PageHeader title={admin ? menu('payments') : t('paymentsTitle')} subtitle={t('paymentsLead')} />
      <Query query={query}>
        {(items) =>
          items.length === 0 && page === 1 ? <EmptyState title={t('noPayments')} /> : (
            <>
              <DataTable label={menu('payments')} rows={items} rowKey={(p) => p.id}
                columns={[
                  { header: t('order'), cell: (p) => <Link href={`${admin ? '/admin' : '/account'}/booking/?id=${p.bookingId}`} className="inline-flex min-h-10 items-center font-bold text-emerald-700 underline">{booking('number', { number: p.number })}</Link> },
                  ...(admin ? [{ header: booking('customer'), cell: (p: PaymentRecord) => p.customerName }] : []),
                  { header: t('date'), cell: (p) => dateTime(p.createdAt) },
                  { header: t('provider'), cell: (p) => t(p.provider === 'cash' ? 'providerCash' : 'providerTest') },
                  { header: t('state'), cell: (p) => <span className={`chip ${TONE[p.status]}`}>{status(p.status)}</span> },
                  { header: t('amount'), cell: (p) => <span className="font-extrabold tabular-nums">{money(p.amount)}</span>, align: 'right' as const },
                ]} />
              <Pager page={page} total={items[0]?.totalCount ?? 0} onPage={setPage} />
            </>
          )
        }
      </Query>
    </>
  );
}
