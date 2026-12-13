'use client';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useCatalog } from '@/lib/catalog';
import { useDraft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';

export function ServiceDetails() {
  const t = useTranslations('services');
  const calc = useTranslations('calc');
  const name = useLocalized();
  const { money } = useFormat();
  const slug = useSearchParams().get('slug');
  const navigate = useNavigate();
  const { update } = useDraft();
  return (
    <Query query={useCatalog()}>
      {({ services, extras }) => {
        const service = services.find((s) => s.slug === slug);
        if (!service) return <EmptyState title={t('notFound')} />;
        const rows = [
          [t('basePrice'), money(service.basePrice)],
          [t('perRoom'), money(service.pricePerRoom)],
          [t('perBathroom'), money(service.pricePerBathroom)],
          [t('baseTime'), calc('duration', { hours: Math.round((service.baseMinutes / 60) * 10) / 10 })],
        ];
        return (
          <>
            <PageHeader title={name(service)} subtitle={name(service, 'description')} />
            <div className="grid gap-4 lg:grid-cols-2">
              <dl className="card divide-y divide-line">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0"><dt className="text-muted">{label}</dt><dd className="text-right font-bold">{value}</dd></div>
                ))}
              </dl>
              <div className="card">
                <h2 className="mb-3 text-lg">{t('extrasTitle')}</h2>
                <ul className="space-y-2 text-sm">
                  {extras.map((e) => <li key={e.slug} className="flex justify-between gap-4"><span>{name(e)}</span><span className="shrink-0 font-semibold">+{money(e.price)}</span></li>)}
                </ul>
              </div>
            </div>
            <Button className="mt-6" onClick={() => { update({ serviceSlug: service.slug, step: 1 }); navigate.push('/book'); }}>{t('book')}</Button>
          </>
        );
      }}
    </Query>
  );
}
