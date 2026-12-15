'use client';
import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/ui/page';
import { DocumentsPanel } from '@/features/documents/documents-panel';

export function CleanerDocuments() {
  const t = useTranslations('staff');
  const menu = useTranslations('menu');
  return (
    <>
      <PageHeader title={menu('documents')} subtitle={t('documentsLead')} />
      <DocumentsPanel />
    </>
  );
}
