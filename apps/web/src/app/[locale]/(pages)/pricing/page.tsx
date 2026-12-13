import { pageTitle } from '@/lib/metadata';
import { PricingPage } from '@/features/public/pricing-page';

export const generateMetadata = pageTitle('nav', 'pricing');

export default function Page() {
  return <PricingPage />;
}
