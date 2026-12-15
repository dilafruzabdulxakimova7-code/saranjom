import { pageTitle } from '@/lib/metadata';
import { CleanerDocuments } from '@/features/cleaner/documents';

export const generateMetadata = pageTitle('menu', 'documents');

export default function Page() {
  return <CleanerDocuments />;
}
