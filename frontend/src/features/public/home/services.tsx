'use client';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/components/link';
import { Query } from '@/components/ui/query';
import { Reveal } from '@/components/ui/reveal';
import { ServiceCard } from '@/features/services/service-card';
import { useCatalog } from '@/lib/catalog';

/** Bento: the first service large, the rest around it. */
export function HomeServices() {
  const t = useTranslations('home');
  return (
    <section aria-labelledby="services-title" className="container-page section">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="eyebrow">{t('servicesEyebrow')}</p>
          <h2 id="services-title" className="title mt-3">{t('servicesTitle')}</h2>
          <p className="lead mt-3">{t('servicesText')}</p>
        </div>
        <Link href="/services" className="btn btn-outline">{t('servicesAll')}<ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <Query query={useCatalog()}>
        {({ services }) => (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {services.slice(0, 5).map((service, i) => (
              <Reveal as="li" key={service.slug} delay={i * 60} className={i === 0 ? 'sm:col-span-2 lg:row-span-2' : ''}>
                <ServiceCard service={service} featured={i === 0} sizes={i === 0 ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw'} />
              </Reveal>
            ))}
          </ul>
        )}
      </Query>
    </section>
  );
}
