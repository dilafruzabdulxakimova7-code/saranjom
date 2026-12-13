'use client';
import { Building2, Hammer, type LucideIcon, PackageOpen, Sparkles, SprayCan } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { Query } from '@/components/ui/query';
import { useCatalog } from '@/lib/catalog';
import { useFormat, useLocalized } from '@/lib/format';

const ICONS: Record<string, LucideIcon> = { standard: SprayCan, deep: Sparkles, 'after-renovation': Hammer, 'move-in-out': PackageOpen, office: Building2 };

export function ServiceGrid() {
  const t = useTranslations('services');
  const name = useLocalized();
  const { money } = useFormat();
  return (
    <Query query={useCatalog()}>
      {({ services }) =>
        services.length === 0 ? (
          <EmptyState title={t('empty')} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const Icon = ICONS[service.slug] ?? Sparkles;
              return (
                <li key={service.slug} className="card flex flex-col gap-3">
                  <span className="grid size-11 place-items-center rounded-2xl bg-mint-100 text-emerald-800"><Icon className="size-5" aria-hidden /></span>
                  <h3 className="text-lg">{name(service)}</h3>
                  <p className="flex-1 text-sm text-muted">{name(service, 'description')}</p>
                  <p className="font-extrabold text-emerald-800">{money(service.basePrice + service.pricePerRoom)} <span className="text-sm font-medium text-muted">{t('from')}</span></p>
                  <Link href={`/services/details/?slug=${service.slug}`} className="btn btn-outline">{t('details')}<span className="sr-only">: {name(service)}</span></Link>
                </li>
              );
            })}
          </ul>
        )
      }
    </Query>
  );
}
