'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Area, areaInputSchema, type Extra, extraInputSchema, type Service, serviceInputSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import type { ZodType } from 'zod';
import { Button } from '@/components/ui/button';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextArea, TextField } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { photos } from '@/lib/photos';
import { useLocalized } from '@/lib/format';

export interface AdminCatalogData { services: Service[]; extras: Extra[]; areas: Area[] }
export type Kind = keyof AdminCatalogData;
export type Item = Service | Extra | Area;
type FieldType = 'text' | 'long' | 'number';

/** Every editable column, in the order shown. The server accepts exactly these. */
const FIELDS: Record<Kind, [string, FieldType][]> = {
  services: [['slug', 'text'], ['nameUz', 'text'], ['nameRu', 'text'], ['descriptionUz', 'long'], ['descriptionRu', 'long'], ['basePrice', 'number'], ['pricePerRoom', 'number'], ['pricePerBathroom', 'number'], ['baseMinutes', 'number'], ['minutesPerRoom', 'number'], ['minutesPerBathroom', 'number'], ['sort', 'number']],
  extras: [['slug', 'text'], ['nameUz', 'text'], ['nameRu', 'text'], ['price', 'number'], ['minutes', 'number'], ['sort', 'number']],
  areas: [['slug', 'text'], ['nameUz', 'text'], ['nameRu', 'text'], ['surcharge', 'number'], ['sort', 'number']],
};
export const PRICE_FIELDS: Record<Kind, string[]> = {
  services: ['basePrice', 'pricePerRoom', 'pricePerBathroom'],
  extras: ['price'],
  areas: ['surcharge'],
};
const SCHEMAS: Record<Kind, ZodType> = { services: serviceInputSchema, extras: extraInputSchema, areas: areaInputSchema };

const lines = (value: FormDataEntryValue | null) => String(value ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

/**
 * Creates or edits one catalog item. `only` limits the inputs shown (the pricing page edits prices);
 * the untouched columns are sent back unchanged because the API replaces the whole item.
 */
export function ItemForm({ kind, item, only, onDone }: { kind: Kind; item: Item | null; only?: string[]; onDone: () => void }) {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const name = useLocalized();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState<string[]>([]);
  const [mismatch, setMismatch] = useState(false);
  const values = (item ?? {}) as unknown as Record<string, unknown>;
  const service = kind === 'services' && !only ? (item as Service | null) : null;
  const content = kind === 'services' && !only;

  const save = useMutation({
    mutationFn: (body: object) => api(`/admin/${kind}${item ? `/${item.id}` : ''}`, { method: item ? 'PUT' : 'POST', body }),
    onSuccess: async () => {
      await Promise.all([['admin-catalog'], ['catalog']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      toast(panel('itemSaved'));
      onDone();
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const shown = (key: string) => !only || only.includes(key);
    const body: Record<string, unknown> = Object.fromEntries(
      FIELDS[kind].map(([key, type]) => [key, !shown(key) ? values[key] : type === 'number' ? Number(data.get(key) || 0) : String(data.get(key) ?? '')]),
    );
    body.isActive = only ? values.isActive : data.get('isActive') === 'on';
    if (content) {
      const uz = lines(data.get('checklistUz'));
      const ru = lines(data.get('checklistRu'));
      setMismatch(uz.length !== ru.length);
      if (uz.length !== ru.length) return;
      body.checklist = uz.map((task, i) => ({ uz: task, ru: ru[i]! }));
      body.imageKey = String(data.get('imageKey') ?? '') || null;
    }
    const parsed = SCHEMAS[kind].safeParse(body);
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
    if (parsed.success) save.mutate(body);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      {only && item && <p className="font-bold">{name(item)}</p>}
      {FIELDS[kind].filter(([key]) => !only || only.includes(key)).map(([key, type]) => {
        const props = { label: t(key as 'slug'), name: key, defaultValue: String(values[key] ?? (type === 'number' ? (key === 'baseMinutes' ? 60 : 0) : '')), error: invalid.includes(key) ? errors('validation') : null };
        return type === 'long' ? <TextArea key={key} {...props} /> : <TextField key={key} {...props} type={type} inputMode={type === 'number' ? 'numeric' : undefined} />;
      })}
      {content && (
        <>
          <SelectField label={panel('image')} name="imageKey" defaultValue={service?.imageKey ?? ''}>
            <option value="">{panel('imageAuto')}</option>
            {Object.entries(photos).map(([key, photo]) => <option key={key} value={key}>{name({ nameUz: photo.uz, nameRu: photo.ru })}</option>)}
          </SelectField>
          <TextArea label={panel('checklistUz')} name="checklistUz" rows={6} defaultValue={service?.checklist?.map((c) => c.uz).join('\n') ?? ''} />
          <TextArea label={panel('checklistRu')} name="checklistRu" rows={6} defaultValue={service?.checklist?.map((c) => c.ru).join('\n') ?? ''} />
          {mismatch && <Alert>{panel('checklistMismatch')}</Alert>}
        </>
      )}
      {!only && (
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" name="isActive" className="size-5 accent-emerald-800" defaultChecked={item?.isActive ?? true} />
          {t('active')}
        </label>
      )}
      {invalid.length > 0 && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}
