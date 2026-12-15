import { pageTitle } from '@/lib/metadata';
import { ServiceTypes } from '@/features/cleaner/services';

export const generateMetadata = pageTitle('menu', 'serviceTypes');

export default function Page() {
  return <ServiceTypes />;
}
