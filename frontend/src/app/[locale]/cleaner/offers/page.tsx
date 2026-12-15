import { pageTitle } from '@/lib/metadata';
import { Offers } from '@/features/cleaner/offers';

export const generateMetadata = pageTitle('menu', 'offers');

export default function Page() {
  return <Offers />;
}
