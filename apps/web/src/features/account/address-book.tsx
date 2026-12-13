'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Address, addressSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Alert, EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { Query } from '@/components/ui/query';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useLocalized } from '@/lib/format';
import { useAddresses } from './use-addresses';

function AddressForm({ address, onDone }: { address: Address | null; onDone: () => void }) {
  const t = useTranslations('account');
  const calc = useTranslations('calc');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const name = useLocalized();
  const areas = useCatalog().data?.areas ?? [];
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState(false);
  const save = useMutation({
    mutationFn: (body: unknown) => api(address ? `/addresses/${address.id}` : '/addresses', { method: address ? 'PUT' : 'POST', body }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['addresses'] }); onDone(); },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = addressSchema.safeParse(raw);
    setInvalid(!parsed.success);
    if (parsed.success) save.mutate(raw);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <TextField label={t('label')} name="label" defaultValue={address?.label} maxLength={60} />
      {/* The key remounts the select once the district list arrives, so the saved value is shown. */}
      <SelectField key={areas.length} label={t('area')} name="areaId" defaultValue={address?.areaId ?? ''}>
        <option value="">{calc('chooseArea')}</option>
        {areas.map((a) => <option key={a.id} value={a.id}>{name(a)}</option>)}
      </SelectField>
      <TextField label={t('street')} name="street" defaultValue={address?.street} autoComplete="street-address" maxLength={200} />
      <TextField label={t('apartment')} name="apartment" optional defaultValue={address?.apartment ?? ''} maxLength={40} />
      <TextField label={t('notes')} name="notes" optional defaultValue={address?.notes ?? ''} maxLength={500} />
      {invalid && <Alert>{errors('validation')}</Alert>}
      <ErrorAlert error={save.error} />
      <Button type="submit" busy={save.isPending}>{common('save')}</Button>
    </form>
  );
}

export function AddressBook() {
  const t = useTranslations('account');
  const common = useTranslations('common');
  const queryClient = useQueryClient();
  const query = useAddresses();
  const [editing, setEditing] = useState<Address | null | 'new'>(null);
  const [removing, setRemoving] = useState<Address | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => api(`/addresses/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
  });
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg">{t('addresses')}</h2>
        <Button variant="outline" onClick={() => setEditing('new')}>{t('addAddress')}</Button>
      </div>
      <ErrorAlert error={remove.error} />
      <Query query={query} rows={1}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noAddresses')} /> : (
            <ul className="space-y-3">
              {items.map((a) => (
                <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0"><p className="font-bold">{a.label}</p><p className="break-words text-sm text-muted">{a.street}{a.apartment && `, ${a.apartment}`}</p></div>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setEditing(a)}>{common('edit')}</Button>
                    <Button variant="danger" onClick={() => setRemoving(a)}>{common('delete')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Query>
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={t('addAddress')}>
        <AddressForm address={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      </Dialog>
      <Dialog open={removing !== null} onClose={() => setRemoving(null)} title={t('deleteAddress')}>
        <p className="mb-4">{removing?.label}</p>
        <div className="flex gap-2">
          <Button variant="danger" onClick={() => { remove.mutate(removing!.id); setRemoving(null); }}>{common('delete')}</Button>
          <Button variant="outline" onClick={() => setRemoving(null)}>{common('cancel')}</Button>
        </div>
      </Dialog>
    </section>
  );
}
