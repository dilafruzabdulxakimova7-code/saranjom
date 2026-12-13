'use client';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { EmptyState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/page';
import { Query } from '@/components/ui/query';
import { useFavorites } from '@/features/favorites/use-favorites';
import { ServiceCard } from '@/features/services/service-card';
import { useCatalog } from '@/lib/catalog';

export function Favorites() {
  const t = useTranslations('cust');
  const menu = useTranslations('menu');
  const nav = useTranslations('nav');
  const { query } = useFavorites();
  const services = useCatalog().data?.services.filter((s) => s.isActive) ?? [];
  return (
    <>
      <PageHeader title={menu('favorites')} subtitle={t('favoritesLead')} />
      <Query query={query}>
        {(slugs) => {
          const chosen = services.filter((s) => slugs.includes(s.slug));
          const rest = services.filter((s) => !slugs.includes(s.slug));
          return (
            <div className="space-y-8">
              {chosen.length ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {chosen.map((s) => (
                    <li key={s.id} className="flex flex-col gap-2">
                      <div className="flex-1"><ServiceCard service={s} /></div>
                      <Link href={`/book?service=${s.slug}`} className="btn btn-primary">{nav('book')}</Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title={t('noFavorites')} hint={t('noFavoritesHint')} />
              )}
              {rest.length > 0 && (
                <section>
                  <h2 className="mb-3 text-lg">{menu('services')}</h2>
                  <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rest.map((s) => <li key={s.id}><ServiceCard service={s} /></li>)}</ul>
                </section>
              )}
            </div>
          );
        }}
      </Query>
    </>
  );
}
