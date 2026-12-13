import { PricingAdmin } from '@/features/admin/catalog';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'pricing');

export default function Page() {
  return <PricingAdmin />;
}
