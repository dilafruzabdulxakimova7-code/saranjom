'use client';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { SelectField } from '@/components/ui/form';
import { Query } from '@/components/ui/query';
import { useCatalog } from '@/lib/catalog';
import { useDraft } from '@/lib/draft';
import { useLocalized } from '@/lib/format';
import { PriceSummary } from './price-summary';
import { quoteFor } from './quote';
import { SizeForm } from './size-form';

/** Public price calculator. Its choices become the booking draft. */
export function Calculator() {
  const t = useTranslations('calc');
  const nav = useTranslations('nav');
  const name = useLocalized();
  const catalog = useCatalog();
  const { draft, update } = useDraft();
  return (
    <Query query={catalog} rows={2}>
      {(data) => {
        if (!draft) return null;
        const result = quoteFor(data, draft);
        return (
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div className="card">
              <SizeForm catalog={data} draft={draft} update={update} />
              <div className="mt-4">
                <SelectField label={t('area')} value={draft.areaId} onChange={(e) => update({ areaId: e.target.value })}>
                  <option value="">{t('chooseArea')}</option>
                  {data.areas.map((a) => <option key={a.id} value={a.id}>{name(a)}</option>)}
                </SelectField>
              </div>
            </div>
            {result && (
              <div className="card h-fit lg:sticky lg:top-20">
                <PriceSummary lines={result.quote.lines} total={result.quote.total} minutes={result.quote.durationMinutes} extras={data.extras} />
                <Link href="/book" className="btn btn-primary mt-4 w-full">{nav('book')}</Link>
              </div>
            )}
          </div>
        );
      }}
    </Query>
  );
}
