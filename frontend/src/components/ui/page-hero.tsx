'use client';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/components/link';
import { Photo } from '@/components/ui/photo';
import type { PhotoKey } from '@/lib/photos';

export function Breadcrumbs({ trail }: { trail: { href?: string; label: string }[] }) {
  const t = useTranslations('shell');
  return (
    <nav aria-label={t('breadcrumbs')}>
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {trail.map((crumb, i) => (
          <li key={crumb.label} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-4 text-muted-soft" aria-hidden />}
            {crumb.href
              ? <Link href={crumb.href} className="inline-flex min-h-11 items-center px-1 font-semibold text-muted underline-offset-4 hover:underline">{crumb.label}</Link>
              : <span aria-current="page" className="px-1 font-bold text-emerald-900">{crumb.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The opening block of a public page: breadcrumbs, one h1, and an optional picture or panel. */
export function PageHero({ crumb, title, lead, photo, aside, children }: {
  crumb: string;
  title: string;
  lead?: string;
  photo?: PhotoKey;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations('pub');
  const home = useTranslations('home');
  const side = photo ? (
    <figure className="relative overflow-hidden rounded-[2rem] rounded-tr-[5rem] bg-sand shadow-float">
      <Photo name={photo} priority sizes="(min-width: 1024px) 40vw, 92vw" className="aspect-[16/10] w-full lg:aspect-[4/3]" />
      <figcaption className="chip absolute bottom-3 right-3 bg-emerald-950/70 text-white">{home('sample')}</figcaption>
    </figure>
  ) : aside;
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(48rem_26rem_at_92%_0%,var(--color-mint-100),transparent_70%),radial-gradient(30rem_18rem_at_0%_100%,var(--color-gold-50),transparent_70%)]" />
      <div className={`container-page relative grid gap-8 pb-10 pt-3 sm:pb-14 ${side ? 'lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14' : ''}`}>
        <div>
          <Breadcrumbs trail={[{ href: '/', label: t('home') }, { label: crumb }]} />
          <h1 className="display mt-4 !text-[clamp(2rem,1.4rem+2.6vw,3.5rem)]">{title}</h1>
          {lead && <p className="lead mt-4 max-w-2xl">{lead}</p>}
          {children && <div className="mt-6">{children}</div>}
        </div>
        {side}
      </div>
    </section>
  );
}
