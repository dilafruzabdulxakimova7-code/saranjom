import { AreasAdmin } from '@/features/admin/catalog';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'areas');

export default function Page() {
  return <AreasAdmin />;
}
