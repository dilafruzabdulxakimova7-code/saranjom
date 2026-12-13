'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Address, type BookingDetail, tashkentIso } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { Link, useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useAddresses } from '@/features/account/use-addresses';
import { useAuth } from '@/features/auth/auth-provider';
import { PriceSummary } from '@/features/pricing/price-summary';
import { quoteFor } from '@/features/pricing/quote';
import { SizeForm } from '@/features/pricing/size-form';
import { api } from '@/lib/api';
import { type Catalog, useCatalog } from '@/lib/catalog';
import { type Draft, useDraft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';
import { slotsFor } from './slots';
import { StepWhenWhere } from './step-when-where';

export function Wizard() {
  const t = useTranslations('book');
  const catalog = useCatalog();
  const { draft, update, reset } = useDraft();
  return (
    <>
      <PageHeader title={t('title')} />
      <Query query={catalog}>{(data) => (draft ? <Steps catalog={data} draft={draft} update={update} reset={reset} /> : null)}</Query>
    </>
  );
}

function Steps({ catalog, draft, update, reset }: { catalog: Catalog; draft: Draft; update: (p: Partial<Draft>) => void; reset: () => void }) {
  const t = useTranslations('book');
  const common = useTranslations('common');
  const auth = useTranslations('auth');
  const name = useLocalized();
  const { dateTime } = useFormat();
  const { status } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const saved = useAddresses().data ?? [];

  const address = saved.find((a) => a.id === draft.addressId);
  const areaId = address?.areaId ?? draft.areaId;
  const result = quoteFor(catalog, draft, areaId);
  const whereReady = !!address || (!!draft.areaId && draft.street.trim().length >= 3);
  const whenReady = slotsFor(draft.date, catalog.booking).includes(draft.time);
  // A stale step from an old draft must not skip missing answers.
  const step = draft.step >= 3 && !(whereReady && whenReady) ? 2 : draft.step;

  const place = useMutation({
    mutationFn: async () => {
      let addressId = address?.id;
      if (!addressId) {
        const created = await api<Address>('/addresses', {
          method: 'POST',
          body: { label: draft.label.trim() || draft.street.trim().slice(0, 60), areaId: draft.areaId, street: draft.street, apartment: draft.apartment, notes: null },
        });
        addressId = created.id;
        update({ addressId });
        await queryClient.invalidateQueries({ queryKey: ['addresses'] });
      }
      return api<BookingDetail>('/bookings', {
        method: 'POST',
        body: {
          serviceSlug: result!.serviceSlug, rooms: draft.rooms, bathrooms: draft.bathrooms, extraSlugs: result!.extraSlugs, addressId,
          scheduledAt: tashkentIso(draft.date, draft.time), paymentMethod: draft.paymentMethod, note: draft.note,
          expectedTotal: result!.quote.total, idempotencyKey: draft.idempotencyKey,
        },
      });
    },
    onSuccess: (booking) => {
      navigate.push(`/account/booking/?id=${booking.id}`);
      reset();
    },
    // The price changed under us: load the new catalog so the summary shows it.
    onError: () => queryClient.invalidateQueries({ queryKey: ['catalog'] }),
  });

  if (!result) return null;
  const service = catalog.services.find((s) => s.slug === result.serviceSlug)!;
  const stepNames = [t('step1'), t('step2'), t('step3')];

  return (
    <>
      <ol className="mb-5 grid grid-cols-3 gap-2 text-xs font-semibold sm:text-sm">
        {stepNames.map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? 'step' : undefined} className={`rounded-full px-2 py-2 text-center ${step >= i + 1 ? 'bg-emerald-800 text-white' : 'bg-mint-100 text-emerald-900'}`}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="card">
          {step === 1 && <SizeForm catalog={catalog} draft={draft} update={update} />}
          {step === 2 && <StepWhenWhere catalog={catalog} draft={draft} update={update} />}
          {step === 3 && (
            <div className="space-y-2">
              <h2 className="text-lg">{t('summary')}</h2>
              <p className="font-semibold">{name(service)}</p>
              <p>{dateTime(tashkentIso(draft.date, draft.time))}</p>
              <p>{address ? `${address.label} — ${address.street}` : draft.street}</p>
              {draft.note && <p className="text-muted">{draft.note}</p>}
            </div>
          )}
          <div className="mt-5 space-y-3">
            <ErrorAlert error={place.error} />
            {step === 3 && status === 'guest' && <p className="text-sm text-muted">{auth('loginToContinue')}</p>}
            <div className="flex flex-wrap justify-between gap-3">
              {step > 1 ? <Button variant="outline" onClick={() => { place.reset(); update({ step: step - 1 }); }}>{common('back')}</Button> : <span />}
              {step < 3 && <Button disabled={step === 2 && !(whereReady && whenReady)} onClick={() => update({ step: step + 1 })}>{common('next')}</Button>}
              {step === 3 && status === 'user' && <Button busy={place.isPending} onClick={() => place.mutate()}>{t('place')}</Button>}
              {step === 3 && status === 'guest' && (
                <span className="flex gap-2">
                  <Link href="/login?next=%2Fbook" className="btn btn-outline">{auth('login')}</Link>
                  <Link href="/register?next=%2Fbook" className="btn btn-primary">{auth('register')}</Link>
                </span>
              )}
            </div>
          </div>
        </div>
        <aside className="card h-fit lg:sticky lg:top-20">
          <PriceSummary lines={result.quote.lines} total={result.quote.total} minutes={result.quote.durationMinutes} extras={catalog.extras} />
        </aside>
      </div>
    </>
  );
}
