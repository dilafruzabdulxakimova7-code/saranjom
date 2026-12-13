'use client';
import { useQuery } from '@tanstack/react-query';
import type { Area, Extra, Service } from '@saranjom/shared';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page';
import { Photo } from '@/components/ui/photo';
import { Query } from '@/components/ui/query';
import { DataTable } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { photoFor } from '@/features/services/service-card';
import { api } from '@/lib/api';
import { useFormat, useLocalized } from '@/lib/format';
import { type AdminCatalogData, type Item, ItemForm, type Kind, PRICE_FIELDS } from './item-form';

const useAdminCatalog = () => useQuery({ queryKey: ['admin-catalog'], queryFn: () => api<AdminCatalogData>('/admin/catalog') });

interface Editing { kind: Kind; item: Item | null; only?: string[] }

function Editor({ editing, onClose }: { editing: Editing | null; onClose: () => void }) {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const common = useTranslations('common');
  const title = !editing?.item ? t('newItem') : editing.only ? panel('editPrice') : common('edit');
  return (
    <Dialog open={editing !== null} onClose={onClose} title={title}>
      {editing && <ItemForm kind={editing.kind} item={editing.item} only={editing.only} onDone={onClose} />}
    </Dialog>
  );
}

function Inactive({ item }: { item: Item }) {
  const t = useTranslations('admin');
  return item.isActive ? null : <span className="chip ml-2 bg-danger-50 text-danger">{t('inactive')}</span>;
}

/** What customers can order: descriptions, photos and task lists. Prices have their own page. */
export function CatalogAdmin() {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const menu = useTranslations('menu');
  const common = useTranslations('common');
  const name = useLocalized();
  const [kind, setKind] = useState<'services' | 'extras'>('services');
  const [editing, setEditing] = useState<Editing | null>(null);
  return (
    <>
      <PageHeader title={menu('services')} subtitle={panel('servicesLead')}
        actions={<Button onClick={() => setEditing({ kind, item: null })}><Plus className="size-4" aria-hidden />{panel(kind === 'services' ? 'addService' : 'addExtra')}</Button>} />
      <Tabs label={menu('services')} value={kind} onChange={setKind} items={[{ value: 'services', label: t('services') }, { value: 'extras', label: t('extras') }]} />
      <Query query={useAdminCatalog()}>
        {(data) => (
          <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {(data[kind] as (Service | Extra)[]).map((item) => (
              <li key={item.id} className="card flex items-center gap-3 !p-3">
                {kind === 'services' && <Photo name={photoFor(item as Service)} alt="" sizes="96px" className="size-20 shrink-0 rounded-xl" />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{name(item)}<Inactive item={item} /></p>
                  {'checklist' in item && <p className="line-clamp-2 text-sm text-muted">{name(item, 'description')}</p>}
                  <p className="text-xs text-muted">{item.slug}{'checklist' in item && ` · ✓ ${item.checklist.length}`}</p>
                </div>
                <Button variant="outline" onClick={() => setEditing({ kind, item })} aria-label={`${common('edit')}: ${name(item)}`}>{common('edit')}</Button>
              </li>
            ))}
          </ul>
        )}
      </Query>
      <Editor editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}

export function PricingAdmin() {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const menu = useTranslations('menu');
  const name = useLocalized();
  const { money } = useFormat();
  const [editing, setEditing] = useState<Editing | null>(null);
  const price = (value: number) => <span className="whitespace-nowrap tabular-nums">{money(value)}</span>;
  const nameCell = (item: Item) => <span className="font-bold">{name(item)}<Inactive item={item} /></span>;
  const edit = (kind: Kind) => ({
    header: panel('actions'),
    align: 'right' as const,
    cell: (item: Item) => <Button variant="outline" onClick={() => setEditing({ kind, item, only: PRICE_FIELDS[kind] })} aria-label={`${panel('editPrice')}: ${name(item)}`}>{panel('editPrice')}</Button>,
  });
  return (
    <>
      <PageHeader title={menu('pricing')} subtitle={panel('pricingLead')} />
      <Query query={useAdminCatalog()}>
        {(data) => (
          <div className="space-y-6">
            <section>
              <h2 className="mb-3 text-lg">{panel('servicePrices')}</h2>
              <DataTable label={panel('servicePrices')} rows={data.services} rowKey={(s) => s.id} columns={[
                { header: panel('name'), cell: nameCell },
                { header: t('basePrice'), cell: (s: Service) => price(s.basePrice) },
                { header: t('pricePerRoom'), cell: (s: Service) => price(s.pricePerRoom) },
                { header: t('pricePerBathroom'), cell: (s: Service) => price(s.pricePerBathroom) },
                edit('services'),
              ]} />
            </section>
            <div className="grid items-start gap-6 2xl:grid-cols-2">
              <section>
                <h2 className="mb-3 text-lg">{panel('extraPrices')}</h2>
                <DataTable label={panel('extraPrices')} rows={data.extras} rowKey={(e) => e.id} columns={[
                  { header: panel('name'), cell: nameCell }, { header: t('price'), cell: (e: Extra) => price(e.price) }, edit('extras'),
                ]} />
              </section>
              <section>
                <h2 className="mb-3 text-lg">{panel('areaPrices')}</h2>
                <DataTable label={panel('areaPrices')} rows={data.areas.filter((a) => a.isActive)} rowKey={(a) => a.id} columns={[
                  { header: panel('name'), cell: nameCell }, { header: t('surcharge'), cell: (a: Area) => price(a.surcharge) }, edit('areas'),
                ]} />
              </section>
            </div>
          </div>
        )}
      </Query>
      <Editor editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}

export function AreasAdmin() {
  const t = useTranslations('admin');
  const panel = useTranslations('panel');
  const menu = useTranslations('menu');
  const common = useTranslations('common');
  const name = useLocalized();
  const { money } = useFormat();
  const [editing, setEditing] = useState<Editing | null>(null);
  return (
    <>
      <PageHeader title={menu('areas')} subtitle={panel('areasLead')}
        actions={<Button onClick={() => setEditing({ kind: 'areas', item: null })}><Plus className="size-4" aria-hidden />{panel('addArea')}</Button>} />
      <Query query={useAdminCatalog()}>
        {(data) => (
          <DataTable label={menu('areas')} rows={[...data.areas].sort((a, b) => Number(b.isActive) - Number(a.isActive))} rowKey={(a) => a.id} columns={[
            { header: panel('name'), cell: (a) => <span className="font-bold">{name(a)}<Inactive item={a} /></span> },
            { header: t('slug'), cell: (a) => a.slug },
            { header: t('surcharge'), cell: (a) => <span className="tabular-nums">{money(a.surcharge)}</span> },
            { header: panel('actions'), align: 'right', cell: (a) => <Button variant="outline" onClick={() => setEditing({ kind: 'areas', item: a })} aria-label={`${common('edit')}: ${name(a)}`}>{common('edit')}</Button> },
          ]} />
        )}
      </Query>
      <Editor editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}
