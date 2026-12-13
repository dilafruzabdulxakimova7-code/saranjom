'use client';
import { type Area, areaInputSchema, type Extra, extraInputSchema, type Service, serviceInputSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import type { ZodType } from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Alert, ErrorAlert } from '@/components/ui/feedback';
import { TextArea, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useFormat, useLocalized } from '@/lib/format';
import { useAdminAction, useAdminList } from './use-admin';

interface AdminCatalog { services: Service[]; extras: Extra[]; areas: Area[] }
type Kind = keyof AdminCatalog;
type Item = Service | Extra | Area;
type FieldType = 'text' | 'long' | 'number';

const FIELDS: Record<Kind, [string, FieldType][]> = {
  services: [['slug', 'text'], ['nameUz', 'text'], ['nameRu', 'text'], ['descriptionUz', 'long'], ['descriptionRu', 'long'], ['basePrice', 'number'], ['pricePerRoom', 'number'], ['pricePerBathroom', 'number'], ['baseMinutes', 'number'], ['minutesPerRoom', 'number'], ['minutesPerBathroom', 'number'], ['sort', 'number']],
  extras: [['slug', 'text'], ['nameUz', 'text'], ['nameRu', 'text'], ['price', 'number'], ['minutes', 'number'], ['sort', 'number']],
  areas: [['slug', 'text'], ['nameUz', 'text'], ['nameRu', 'text'], ['surcharge', 'number'], ['sort', 'number']],
};
const SCHEMAS: Record<Kind, ZodType> = { services: serviceInputSchema, extras: extraInputSchema, areas: areaInputSchema };

function ItemForm({ kind, item, onDone }: { kind: Kind; item: Item | null; onDone: () => void }) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const [invalid, setInvalid] = useState<string[]>([]);
  const save = useAdminAction<object>('admin-catalog', async (body) => {
    await api(`/admin/${kind}${item ? `/${item.id}` : ''}`, { method: item ? 'PUT' : 'POST', body });
    onDone();
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      ...Object.fromEntries(FIELDS[kind].map(([key, type]) => [key, type === 'number' ? Number(data.get(key) || 0) : String(data.get(key) ?? '')])),
      isActive: data.get('isActive') === 'on',
    };
    const parsed = SCHEMAS[kind].safeParse(body);
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path[0])));
    if (parsed.success) save.mutate(body);
  };
  const values = (item ?? {}) as unknown as Record<string, string | number | boolean>;
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      {FIELDS[kind].map(([key, type]) => {
        const props = { label: t(key as 'slug'), name: key, defaultValue: String(values[key] ?? (type === 'number' ? (key === 'baseMinutes' ? 60 : 0) : '')), error: invalid.includes(key) ? errors('validation') : null };
        return type === 'long' ? <TextArea key={key} {...props} /> : <TextField key={key} {...props} type={type} inputMode={type === 'number' ? 'numeric' : undefined} />;
      })}
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" name="isActive" className="size-5 accent-emerald-800" defaultChecked={item?.isActive ?? true} />
        {t('active')}
      </label>
      {invalid.length > 0 && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function CatalogAdmin() {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const name = useLocalized();
  const { money } = useFormat();
  const [kind, setKind] = useState<Kind>('services');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const query = useAdminList<AdminCatalog>('admin-catalog', '/admin/catalog');
  const price = (item: Item) => money('basePrice' in item ? item.basePrice : 'price' in item ? item.price : item.surcharge);
  return (
    <>
      <PageHeader title={t('catalog')} actions={<Button onClick={() => setEditing('new')}>{t('newItem')}</Button>} />
      <div role="tablist" aria-label={t('catalog')} className="mb-4 flex gap-2 overflow-x-auto">
        {(['services', 'extras', 'areas'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={`btn shrink-0 ${kind === k ? 'btn-primary' : 'btn-outline'}`} onClick={() => setKind(k)}>{t(k)}</button>
        ))}
      </div>
      <Query query={query}>
        {(data) => (
          <ul className="space-y-2">
            {(data[kind] as Item[]).map((item) => (
              <li key={item.id} className="card flex flex-wrap items-center justify-between gap-3 !p-4">
                <div>
                  <p className="font-bold">{name(item)} {!item.isActive && <span className="chip bg-red-50 text-danger">{t('inactive')}</span>}</p>
                  <p className="text-sm text-muted">{item.slug} · {price(item)}</p>
                </div>
                <Button variant="outline" onClick={() => setEditing(item)}>{common('edit')}</Button>
              </li>
            ))}
          </ul>
        )}
      </Query>
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('newItem') : common('edit')}>
        <ItemForm kind={kind} item={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      </Dialog>
    </>
  );
}
