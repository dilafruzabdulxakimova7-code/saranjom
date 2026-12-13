'use client';
import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { Calculator } from '@/features/pricing/calculator';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';

export function PricingPage() {
  const t = useTranslations('pricing');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <Query query={useCatalog()}>
        {({ services, areas }) => (
          <div className="mb-8 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <div className="card overflow-x-auto !p-0">
              <table className="w-full min-w-md text-left text-sm">
                <thead className="bg-mint-50"><tr>{[t('service'), t('base'), t('room'), t('bathroom')].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {services.map((s) => (
                    <tr key={s.slug}>
                      <th scope="row" className="px-4 py-3 font-semibold">{name(s)}</th>
                      {[s.basePrice, s.pricePerRoom, s.pricePerBathroom].map((v, i) => <td key={i} className="whitespace-nowrap px-4 py-3 tabular-nums">{money(v)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h2 className="mb-3 text-lg">{t('areasTitle')}</h2>
              <ul className="space-y-1.5 text-sm">
                {areas.map((a) => <li key={a.slug} className="flex justify-between gap-3"><span>{name(a)}</span><span className="font-semibold">{a.surcharge ? `+${money(a.surcharge)}` : t('free')}</span></li>)}
              </ul>
            </div>
          </div>
        )}
      </Query>
      <Calculator />
    </>
  );
}
