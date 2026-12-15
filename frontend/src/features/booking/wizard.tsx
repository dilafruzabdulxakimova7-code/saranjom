'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Address, type BookingDetail, tashkentIso } from '@saranjom/shared';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@/components/link';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert, Loading } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useAddresses } from '@/features/account/use-addresses';
import { useAuth } from '@/features/auth/auth-provider';
import { PriceSummary } from '@/features/pricing/price-summary';
import { quoteFor } from '@/features/pricing/quote';
import { api } from '@/lib/api';
import { type Catalog, useCatalog } from '@/lib/catalog';
import { type Draft, useDraft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';
import { slotsFor } from './slots';
import { PaymentChoice, StepAddress, StepExtras, StepHome, StepNote, StepSchedule, StepService } from './wizard-steps';

const STEPS = ['Service', 'Home', 'Extras', 'Address', 'Schedule', 'Price', 'Note', 'Confirm'] as const;
const LAST = STEPS.length;

function Steps({ catalog, draft, update, reset }: { catalog: Catalog; draft: Draft; update: (p: Partial<Draft>) => void; reset: () => void }) {
  const t = useTranslations('wizard');
  const book = useTranslations('book');
  const calc = useTranslations('calc');
  const common = useTranslations('common');
  const auth = useTranslations('auth');
  const name = useLocalized();
  const { money, dateTime } = useFormat();
  const { status } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const saved = useAddresses().data ?? [];
  const [refused, setRefused] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const service = catalog.services.find((s) => s.slug === draft.serviceSlug);
  const address = saved.find((a) => a.id === draft.addressId);
  const area = catalog.areas.find((a) => a.id === (address?.areaId ?? draft.areaId));
  const result = quoteFor(catalog, draft, area?.id ?? '');

  /** What still has to be answered on a step, or null. */
  const problem = (step: number): string | null => {
    if (step === 1 && !service) return t('pickService');
    if (step === 4 && !address && !(area && draft.street.trim().length >= 3)) return t('badAddress');
    if (step === 5 && !slotsFor(draft.date, catalog.booking).includes(draft.time)) return t('pickTime');
    return null;
  };
  // A stored draft (or a time that has passed since) must not skip an unanswered step.
  const blocked = [1, 4, 5].find((step) => problem(step));
  const step = Math.max(1, Math.min(draft.step, blocked ?? LAST));

  // Keyboard and screen-reader users are taken to the new question, not left on the old button.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus();
  }, [step]);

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

  const go = (next: number) => {
    moved.current = true;
    setRefused(null);
    place.reset();
    update({ step: next });
  };
  const forward = () => (problem(step) ? setRefused(step) : go(step + 1));

  if (!result) return null;
  const key = STEPS[step - 1]!;
  const props = { catalog, draft, update };
  const extras = catalog.extras.filter((e) => draft.extraSlugs.includes(e.slug));
  const rows: [number, string][] = service && draft.date && draft.time ? [
    [1, name(service)],
    [2, `${calc('rooms')}: ${draft.rooms} · ${calc('bathrooms')}: ${draft.bathrooms}`],
    [3, extras.map((e) => name(e)).join(', ') || t('noExtras')],
    [4, [area && name(area), address ? `${address.label} — ${address.street}` : draft.street].filter(Boolean).join(', ')],
    [5, dateTime(tashkentIso(draft.date, draft.time))],
    [6, `${money(result.quote.total)} · ${book(draft.paymentMethod === 'cash' ? 'cash' : 'testCard')}`],
    [7, draft.note.trim() || t('noNote')],
  ] : [];

  return (
    <>
      <nav aria-label={t('steps')} className="mb-5">
        <ol className="grid grid-cols-8 gap-1.5">
          {STEPS.map((id, i) => {
            const n = i + 1;
            return (
              <li key={id} aria-current={n === step ? 'step' : undefined}>
                <button type="button" disabled={n >= step} onClick={() => go(n)} className="flex min-h-10 w-full flex-col justify-center gap-1.5 text-left disabled:cursor-default">
                  <span className={`block h-1.5 rounded-full ${n <= step ? 'bg-emerald-800' : 'bg-mint-100'}`} />
                  <span className={`hidden truncate text-xs font-semibold lg:block ${n === step ? 'text-emerald-900' : 'text-muted'}`}>{t(`step${id}`)}</span>
                  <span className="sr-only lg:hidden">{t(`step${id}`)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
        <form className="card min-w-0" noValidate onSubmit={(e) => { e.preventDefault(); if (step < LAST) forward(); }}>
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('progress', { n: step, total: LAST })}</p>
          <h2 ref={heading} tabIndex={-1} className="mb-4 mt-1 text-xl outline-none sm:text-2xl">{t(`title${key}`)}</h2>

          {step === 1 && <StepService {...props} />}
          {step === 2 && <StepHome {...props} />}
          {step === 3 && <StepExtras {...props} />}
          {step === 4 && <StepAddress {...props} saved={saved} />}
          {step === 5 && <StepSchedule {...props} />}
          {step === 6 && (
            <div className="space-y-5">
              <PriceSummary lines={result.quote.lines} total={result.quote.total} minutes={result.quote.durationMinutes} extras={catalog.extras} />
              <p className="text-sm text-muted">{t('priceNote')}</p>
              <PaymentChoice {...props} />
            </div>
          )}
          {step === 7 && <StepNote {...props} />}
          {step === LAST && (
            <dl className="divide-y divide-line">
              {rows.map(([n, value]) => (
                <div key={n} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold text-muted">{t(`step${STEPS[n - 1]!}`)}</dt>
                    <dd className="break-words font-semibold">{value}</dd>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => go(n)} aria-label={t('editStep', { step: t(`step${STEPS[n - 1]!}`) })}>{t('edit')}</button>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-5 space-y-3">
            {refused === step && problem(step) && <Alert>{problem(step)}</Alert>}
            <ErrorAlert error={place.error} />
            {step === LAST && status === 'guest' && <p className="text-sm text-muted">{auth('loginToContinue')}</p>}
            {step > 1 && step !== 6 && (
              <p className="flex items-baseline justify-between gap-3 border-t border-line pt-3 lg:hidden">
                <span className="font-bold">{calc('total')}</span><span className="text-xl font-extrabold tabular-nums text-emerald-800">{money(result.quote.total)}</span>
              </p>
            )}
            <div className="flex flex-wrap justify-between gap-3">
              {step > 1 ? <Button variant="outline" onClick={() => go(step - 1)}>{common('back')}</Button> : <span />}
              {step < LAST && <Button type="submit">{common('next')}</Button>}
              {step === LAST && status === 'user' && <Button busy={place.isPending} onClick={() => place.mutate()}>{book('place')}</Button>}
              {step === LAST && status === 'guest' && (
                <span className="flex flex-wrap gap-2">
                  <Link href="/login?next=%2Fbook" className="btn btn-outline">{auth('login')}</Link>
                  <Link href="/register?next=%2Fbook" className="btn btn-primary">{auth('register')}</Link>
                </span>
              )}
            </div>
          </div>
        </form>

        <aside className="card hidden lg:sticky lg:top-20 lg:block">
          {service && <p className="mb-3 font-bold text-emerald-900">{name(service)}</p>}
          {step !== 6 && <PriceSummary lines={result.quote.lines} total={result.quote.total} minutes={result.quote.durationMinutes} extras={catalog.extras} />}
          {step === 6 && <p className="text-sm text-muted">{t('priceNote')}</p>}
        </aside>
      </div>
    </>
  );
}

function Body() {
  const catalog = useCatalog();
  const { draft, update, reset } = useDraft();
  const wanted = useSearchParams().get('service');
  const applied = useRef(false);
  const ready = !!draft && !!catalog.data;

  // `/book?service=deep` (favourites, "book again") preselects that service once.
  useEffect(() => {
    if (!ready || applied.current) return;
    applied.current = true;
    if (wanted && catalog.data!.services.some((s) => s.slug === wanted)) update({ serviceSlug: wanted, step: 1 });
  }, [ready, wanted, catalog.data, update]);

  return <Query query={catalog}>{(data) => (draft ? <Steps catalog={data} draft={draft} update={update} reset={reset} /> : null)}</Query>;
}

export function Wizard() {
  const t = useTranslations('book');
  return (
    <>
      <PageHeader title={t('title')} />
      <Suspense fallback={<Loading />}><Body /></Suspense>
    </>
  );
}
