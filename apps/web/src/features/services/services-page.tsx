'use client';
import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/ui/page';
import { ServiceGrid } from './service-grid';

export function ServicesPage() {
  const t = useTranslations('services');
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <ServiceGrid />
    </>
  );
}
