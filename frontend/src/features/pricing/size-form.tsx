'use client';
import { LIMITS } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { SelectField } from '@/components/ui/form';
import type { Catalog } from '@/lib/catalog';
import type { Draft } from '@/lib/draft';
import { useFormat, useLocalized } from '@/lib/format';
import { Counter } from './counter';

/** Service, size and extras. Shared by the calculator and the booking wizard. */
export function SizeForm({ catalog, draft, update }: { catalog: Catalog; draft: Draft; update: (patch: Partial<Draft>) => void }) {
  const t = useTranslations('calc');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <div className="space-y-4">
      <SelectField label={t('service')} value={draft.serviceSlug || catalog.services[0]?.slug} onChange={(e) => update({ serviceSlug: e.target.value })}>
        {catalog.services.map((s) => <option key={s.slug} value={s.slug}>{name(s)}</option>)}
      </SelectField>
      <div className="grid gap-3 sm:grid-cols-2">
        <Counter label={t('rooms')} value={draft.rooms} min={LIMITS.minRooms} max={LIMITS.maxRooms} onChange={(rooms) => update({ rooms })} />
        <Counter label={t('bathrooms')} value={draft.bathrooms} min={LIMITS.minBathrooms} max={LIMITS.maxBathrooms} onChange={(bathrooms) => update({ bathrooms })} />
      </div>
      <fieldset>
        <legend className="label">{t('extras')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {catalog.extras.map((extra) => {
            const checked = draft.extraSlugs.includes(extra.slug);
            return (
              <label key={extra.slug} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${checked ? 'border-emerald-600 bg-mint-50' : 'border-line bg-white'}`}>
                <input type="checkbox" className="size-4 accent-emerald-800" checked={checked}
                  onChange={() => update({ extraSlugs: checked ? draft.extraSlugs.filter((s) => s !== extra.slug) : [...draft.extraSlugs, extra.slug] })} />
                <span className="flex-1 font-medium">{name(extra)}</span>
                <span className="shrink-0 text-muted">+{money(extra.price)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
