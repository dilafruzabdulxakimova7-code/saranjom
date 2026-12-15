import { pageTitle } from '@/lib/metadata';
import { CatalogAdmin } from '@/features/admin/catalog';

export const generateMetadata = pageTitle('admin', 'catalog');

export default function Page() {
  return <CatalogAdmin />;
}
