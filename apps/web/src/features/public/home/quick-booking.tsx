'use client';
import { LIMITS } from '@saranjom/shared';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useNavigate } from '@/components/link';
import { SelectField, TextField } from '@/components/ui/form';
import { Query } from '@/components/ui/query';
import { tashkentDate } from '@/features/booking/slots';
import { quoteFor } from '@/features/pricing/quote';
import { useCatalog } from '@/lib/catalog';
import { useDraft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';

/** Four answers and an estimate. The choices become the booking draft, so nothing is typed twice. */
export function QuickBooking() {
  const t = useTranslations('home');
  const calc = useTranslations('calc');
  const account = useTranslations('account');
  const name = useLocalized();
  const { money } = useFormat();
  const catalog = useCatalog();
  const { draft, update } = useDraft();
  const navigate = useNavigate();

  return (
    <section id="quick" aria-labelledby="quick-title" className="container-page relative z-10 -mt-14 scroll-mt-24 lg:-mt-16">
      <div className="panel p-5 shadow-float sm:p-7">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="quick-title" className="text-xl sm:text-2xl">{t('quickTitle')}</h2>
          <p className="text-sm text-muted">{t('quickText')}</p>
        </div>
        <Query query={catalog} rows={1}>
          {(data) => {
            if (!draft) return null;
            const result = quoteFor(data, draft);
            return (
              <form
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_1.2fr_1fr_auto] lg:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  update({ serviceSlug: result?.serviceSlug ?? draft.serviceSlug, step: 1 });
                  navigate.push('/book');
                }}
              >
                <SelectField label={calc('service')} value={draft.serviceSlug || data.services[0]?.slug} onChange={(e) => update({ serviceSlug: e.target.value })}>
                  {data.services.map((s) => <option key={s.slug} value={s.slug}>{name(s)}</option>)}
                </SelectField>
                <SelectField label={t('quickRooms')} value={draft.rooms} onChange={(e) => update({ rooms: Number(e.target.value) })}>
                  {Array.from({ length: LIMITS.maxRooms - LIMITS.minRooms + 1 }, (_, i) => i + LIMITS.minRooms).map((n) => <option key={n} value={n}>{n}</option>)}
                </SelectField>
                <SelectField label={account('area')} value={draft.areaId} onChange={(e) => update({ areaId: e.target.value, addressId: '' })}>
                  <option value="">{calc('chooseArea')}</option>
                  {data.areas.map((a) => <option key={a.id} value={a.id}>{name(a)}</option>)}
                </SelectField>
                <TextField label={t('quickDate')} type="date" value={draft.date} min={tashkentDate()} max={tashkentDate(data.booking.maxDaysAhead)}
                  onChange={(e) => update({ date: e.target.value, time: '' })} />
                <div className="sm:col-span-2 lg:col-span-1 lg:min-w-56">
                  <p className="mb-1.5 flex items-baseline justify-between gap-3 text-sm lg:justify-end">
                    <span className="font-semibold text-muted">{t('quickPrice')}</span>
                    <span className="text-xl font-extrabold tabular-nums text-emerald-900" aria-live="polite" data-testid="quick-total">{result ? money(result.quote.total) : '—'}</span>
                  </p>
                  <button type="submit" className="btn btn-gold btn-lg w-full !bg-gold-400 hover:!bg-gold-200">{t('quickGo')}<ArrowRight className="size-5" aria-hidden /></button>
                </div>
              </form>
            );
          }}
        </Query>
      </div>
    </section>
  );
}
