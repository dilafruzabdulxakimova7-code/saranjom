import { pageTitle } from '@/lib/metadata';
import { ServicesPage } from '@/features/services/services-page';

export const generateMetadata = pageTitle('nav', 'services');

export default function Page() {
  return <ServicesPage />;
}
