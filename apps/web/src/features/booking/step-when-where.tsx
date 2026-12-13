'use client';
import { useTranslations } from 'next-intl';
import { SelectField, TextArea, TextField } from '@/components/ui/form';
import { useAddresses } from '@/features/account/use-addresses';
import type { Catalog } from '@/lib/catalog';
import type { Draft } from '@/lib/draft';
import { useLocalized } from '@/lib/format';
import { slotsFor, tashkentDate } from './slots';

export function StepWhenWhere({ catalog, draft, update }: { catalog: Catalog; draft: Draft; update: (patch: Partial<Draft>) => void }) {
  const t = useTranslations('book');
  const account = useTranslations('account');
  const calc = useTranslations('calc');
  const name = useLocalized();
  const saved = useAddresses().data ?? [];
  const usingSaved = saved.some((a) => a.id === draft.addressId);
  const slots = slotsFor(draft.date, catalog.booking);
  const testPayments = process.env.NEXT_PUBLIC_PAYMENTS_TEST_MODE === 'true';

  return (
    <div className="space-y-4">
      {saved.length > 0 && (
        <SelectField label={t('address')} value={usingSaved ? draft.addressId : ''} onChange={(e) => update({ addressId: e.target.value })}>
          {saved.map((a) => <option key={a.id} value={a.id}>{a.label} — {a.street}</option>)}
          <option value="">{t('newAddress')}</option>
        </SelectField>
      )}
      {!usingSaved && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label={account('area')} value={draft.areaId} onChange={(e) => update({ areaId: e.target.value })} required>
            <option value="">{calc('chooseArea')}</option>
            {catalog.areas.map((a) => <option key={a.id} value={a.id}>{name(a)}</option>)}
          </SelectField>
          <TextField label={account('street')} value={draft.street} autoComplete="street-address" maxLength={200} onChange={(e) => update({ street: e.target.value })} />
          <TextField label={account('apartment')} optional value={draft.apartment} maxLength={40} onChange={(e) => update({ apartment: e.target.value })} />
          <TextField label={account('label')} optional value={draft.label} maxLength={60} onChange={(e) => update({ label: e.target.value })} />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t('date')} type="date" value={draft.date} min={tashkentDate()} max={tashkentDate(catalog.booking.maxDaysAhead)}
          onChange={(e) => update({ date: e.target.value, time: '' })} />
        <SelectField label={t('time')} value={slots.includes(draft.time) ? draft.time : ''} disabled={slots.length === 0} onChange={(e) => update({ time: e.target.value })}>
          <option value="">{t('selectTime')}</option>
          {slots.map((s) => <option key={s} value={s}>{s}</option>)}
        </SelectField>
      </div>
      <TextArea label={t('note')} optional hint={t('noteHint')} value={draft.note} maxLength={500} onChange={(e) => update({ note: e.target.value })} />
      {testPayments && (
        <SelectField label={t('payment')} value={draft.paymentMethod} onChange={(e) => update({ paymentMethod: e.target.value as Draft['paymentMethod'] })} hint={t('testCardHint')}>
          <option value="cash">{t('cash')}</option>
          <option value="test_card">{t('testCard')}</option>
        </SelectField>
      )}
    </div>
  );
}
