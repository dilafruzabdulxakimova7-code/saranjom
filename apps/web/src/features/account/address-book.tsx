'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Address, addressSchema } from '@saranjom/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Confirm } from '@/components/ui/confirm';
import { Alert, EmptyState, ErrorAlert } from '@/components/ui/feedback';
import { SelectField, TextField } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { MapPin, Plus } from 'lucide-react';
import { useLocalized } from '@/lib/format';
import { useAddresses } from './use-addresses';

function AddressForm({ address, onDone }: { address: Address | null; onDone: () => void }) {
  const t = useTranslations('account');
  const calc = useTranslations('calc');
  const common = useTranslations('common');
  const errors = useTranslations('errors');
  const name = useLocalized();
  const areas = useCatalog().data?.areas ?? [];
  const cust = useTranslations('cust');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState(false);
  const save = useMutation({
    mutationFn: (body: unknown) => api(address ? `/addresses/${address.id}` : '/addresses', { method: address ? 'PUT' : 'POST', body }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['addresses'] }); toast(cust('addressSaved')); onDone(); },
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
  const cust = useTranslations('cust');
  const common = useTranslations('common');
  const name = useLocalized();
  const areas = useCatalog().data?.areas ?? [];
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useAddresses();
  const [editing, setEditing] = useState<Address | null | 'new'>(null);
  const [removing, setRemoving] = useState<Address | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => api(`/addresses/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setRemoving(null);
      toast(cust('addressDeleted'));
    },
  });
  const add = <Button onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden />{t('addAddress')}</Button>;
  return (
    <>
      <PageHeader title={t('addresses')} subtitle={cust('addressesLead')} actions={add} />
      <Query query={query} rows={2}>
        {(items) =>
          items.length === 0 ? <EmptyState title={t('noAddresses')} /> : (
            <ul className="grid gap-3 md:grid-cols-2">
              {items.map((a) => {
                const area = areas.find((x) => x.id === a.areaId);
                return (
                  <li key={a.id} className="card flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint-100 text-emerald-800"><MapPin className="size-5" aria-hidden /></span>
                      <div className="min-w-0">
                        <p className="font-bold">{a.label}</p>
                        <p className="break-words text-sm text-muted">{area && `${name(area)}, `}{a.street}{a.apartment && `, ${a.apartment}`}</p>
                        {a.notes && <p className="break-words text-sm text-muted">{a.notes}</p>}
                      </div>
                    </div>
                    <div className="mt-auto flex gap-2">
                      <Button variant="outline" onClick={() => setEditing(a)}>{common('edit')}</Button>
                      <Button variant="danger" onClick={() => { remove.reset(); setRemoving(a); }}>{common('delete')}</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Query>
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('addAddress') : cust('editAddress')}>
        <AddressForm address={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      </Dialog>
      <Confirm open={removing !== null} onClose={() => setRemoving(null)} title={t('deleteAddress')} text={removing ? `${removing.label} — ${removing.street}` : ''}
        action={common('delete')} danger busy={remove.isPending} onConfirm={() => remove.mutate(removing!.id)}>
        <div className="mb-3"><ErrorAlert error={remove.error} /></div>
      </Confirm>
    </>
  );
}
