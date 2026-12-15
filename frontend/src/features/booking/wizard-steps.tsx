'use client';
import { type Address, LIMITS, tashkentIso } from '@saranjom/shared';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { SelectField, TextArea, TextField } from '@/components/ui/form';
import { Photo } from '@/components/ui/photo';
import { Counter } from '@/features/pricing/counter';
import { photoFor, startingHours, startingPrice } from '@/features/services/service-card';
import type { Catalog } from '@/lib/catalog';
import type { Draft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';
import { slotsFor, tashkentDate } from './slots';

export interface StepProps {
  catalog: Catalog;
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
}

/** A radio or checkbox drawn as a card; the real input stays for keyboard and screen readers. */
function Choice({ type, name, checked, onChange, children, className = '' }: {
  type: 'radio' | 'checkbox'; name: string; checked: boolean; onChange: () => void; children: ReactNode; className?: string;
}) {
  return (
    <label className={`relative flex cursor-pointer gap-3 rounded-2xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-600 ${checked ? 'border-emerald-700 bg-mint-50' : 'border-line bg-white hover:border-mint-300'} ${className}`}>
      <input type={type} name={name} className="sr-only" checked={checked} onChange={onChange} />
      {children}
      {checked && <span aria-hidden className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-emerald-800 text-white"><Check className="size-3.5" /></span>}
    </label>
  );
}

export function StepService({ catalog, draft, update }: StepProps) {
  const t = useTranslations('wizard');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {catalog.services.map((s) => (
        <Choice key={s.slug} type="radio" name="service" checked={draft.serviceSlug === s.slug} onChange={() => update({ serviceSlug: s.slug })}>
          <Photo name={photoFor(s)} alt="" sizes="96px" className="size-20 shrink-0 rounded-xl" />
          <span className="min-w-0 pr-5">
            <span className="block font-bold text-emerald-900">{name(s)}</span>
            <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{name(s, 'description')}</span>
            <span className="mt-1 block text-sm font-semibold">{t('fromPrice', { price: money(startingPrice(s)) })} · {t('hours', { hours: startingHours(s) })}</span>
          </span>
        </Choice>
      ))}
    </div>
  );
}

export function StepHome({ draft, update }: StepProps) {
  const t = useTranslations('wizard');
  const calc = useTranslations('calc');
  return (
    <div className="space-y-3">
      <Counter label={calc('rooms')} value={draft.rooms} min={LIMITS.minRooms} max={LIMITS.maxRooms} onChange={(rooms) => update({ rooms })} />
      <Counter label={calc('bathrooms')} value={draft.bathrooms} min={LIMITS.minBathrooms} max={LIMITS.maxBathrooms} onChange={(bathrooms) => update({ bathrooms })} />
      <p className="text-sm text-muted">{t('homeHint')}</p>
    </div>
  );
}

export function StepExtras({ catalog, draft, update }: StepProps) {
  const t = useTranslations('wizard');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <fieldset>
      <legend className="mb-3 text-sm text-muted">{t('extrasHint')}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {catalog.extras.map((extra) => {
          const checked = draft.extraSlugs.includes(extra.slug);
          return (
            <Choice key={extra.slug} type="checkbox" name="extras" checked={checked}
              onChange={() => update({ extraSlugs: checked ? draft.extraSlugs.filter((s) => s !== extra.slug) : [...draft.extraSlugs, extra.slug] })}>
              <span className="min-w-0 pr-5">
                <span className="block font-bold text-emerald-900">{name(extra)}</span>
                <span className="block text-sm text-muted">+{money(extra.price)} · {t('addMinutes', { minutes: extra.minutes })}</span>
              </span>
            </Choice>
          );
        })}
      </div>
    </fieldset>
  );
}

export function StepAddress({ catalog, draft, update, saved }: StepProps & { saved: Address[] }) {
  const t = useTranslations('wizard');
  const account = useTranslations('account');
  const calc = useTranslations('calc');
  const name = useLocalized();
  const usingSaved = saved.some((a) => a.id === draft.addressId);
  return (
    <div className="space-y-4">
      {saved.length > 0 && (
        <div role="radiogroup" aria-label={account('addresses')} className="grid gap-3 sm:grid-cols-2">
          {saved.map((a) => (
            <Choice key={a.id} type="radio" name="address" checked={draft.addressId === a.id} onChange={() => update({ addressId: a.id })}>
              <span className="min-w-0 pr-5">
                <span className="block font-bold text-emerald-900">{a.label}</span>
                <span className="block break-words text-sm text-muted">{a.street}{a.apartment && `, ${a.apartment}`}</span>
              </span>
            </Choice>
          ))}
          <Choice type="radio" name="address" checked={!usingSaved} onChange={() => update({ addressId: '' })}>
            <span className="self-center font-bold text-emerald-900">{t('otherAddress')}</span>
          </Choice>
        </div>
      )}
      {!usingSaved && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label={account('area')} value={draft.areaId} onChange={(e) => update({ areaId: e.target.value })} required>
            <option value="">{calc('chooseArea')}</option>
            {catalog.areas.map((a) => <option key={a.id} value={a.id}>{name(a)}</option>)}
          </SelectField>
          <TextField label={account('street')} value={draft.street} autoComplete="street-address" maxLength={200} required onChange={(e) => update({ street: e.target.value })} />
          <TextField label={account('apartment')} optional value={draft.apartment} maxLength={40} onChange={(e) => update({ apartment: e.target.value })} />
          <TextField label={account('label')} optional value={draft.label} maxLength={60} onChange={(e) => update({ label: e.target.value })} />
        </div>
      )}
    </div>
  );
}

const QUICK_DAYS = 14;

export function StepSchedule({ catalog, draft, update }: StepProps) {
  const t = useTranslations('wizard');
  const book = useTranslations('book');
  const weekday = useTranslations('weekdays');
  const rules = catalog.booking;
  const days = Array.from({ length: Math.min(QUICK_DAYS, rules.maxDaysAhead) + 1 }, (_, i) => ({ i, date: tashkentDate(i) })).filter((d) => slotsFor(d.date, rules).length > 0);
  const slots = slotsFor(draft.date, rules);
  const dayName = (i: number, date: string) => (i === 0 ? t('today') : i === 1 ? t('tomorrow') : weekday(`d${new Date(tashkentIso(date, '12:00')).getUTCDay()}` as 'd0'));
  const pill = (checked: boolean) =>
    `relative cursor-pointer rounded-xl border text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-600 ${checked ? 'border-emerald-800 bg-emerald-800 text-white' : 'border-line bg-white hover:border-mint-300'}`;
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="label">{book('date')}</legend>
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
          {days.map(({ i, date }) => (
            <label key={date} className={`min-w-24 shrink-0 px-3 py-2 ${pill(draft.date === date)}`}>
              <input type="radio" name="day" className="sr-only" checked={draft.date === date} onChange={() => update({ date, time: '' })} />
              <span className="block text-xs">{dayName(i, date)}</span>
              <span className="block font-extrabold tabular-nums">{date.slice(8)}.{date.slice(5, 7)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="max-w-56">
        <TextField label={t('otherDate')} type="date" value={draft.date} min={tashkentDate()} max={tashkentDate(rules.maxDaysAhead)} onChange={(e) => update({ date: e.target.value, time: '' })} />
      </div>
      {draft.date && (
        <fieldset>
          <legend className="label">{book('time')}</legend>
          {slots.length === 0 ? <p className="text-sm text-danger">{t('noSlots')}</p> : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {slots.map((slot) => (
                <label key={slot} className={`grid min-h-11 place-items-center font-bold tabular-nums ${pill(draft.time === slot)}`}>
                  <input type="radio" name="time" className="sr-only" checked={draft.time === slot} onChange={() => update({ time: slot })} />
                  {slot}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
}

export function StepNote({ draft, update }: StepProps) {
  const book = useTranslations('book');
  return (
    <TextArea label={book('note')} optional hint={book('noteHint')} rows={5} value={draft.note} maxLength={500} onChange={(e) => update({ note: e.target.value })} />
  );
}

export function PaymentChoice({ draft, update }: StepProps) {
  const book = useTranslations('book');
  // Only cash unless the deployment explicitly runs the clearly-labelled test gateway.
  const testPayments = process.env.NEXT_PUBLIC_PAYMENTS_TEST_MODE === 'true';
  if (!testPayments) return <p className="text-sm"><span className="font-bold">{book('payment')}:</span> {book('cash')}</p>;
  return (
    <fieldset>
      <legend className="label">{book('payment')}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['cash', 'test_card'] as const).map((method) => (
          <Choice key={method} type="radio" name="payment" checked={draft.paymentMethod === method} onChange={() => update({ paymentMethod: method })}>
            <span className="min-w-0 pr-5">
              <span className="block font-bold text-emerald-900">{book(method === 'cash' ? 'cash' : 'testCard')}</span>
              {method === 'test_card' && <span className="block text-sm text-muted">{book('testCardHint')}</span>}
            </span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}
