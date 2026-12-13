import { pageTitle } from '@/lib/metadata';
import { Earnings } from '@/features/cleaner/earnings';

export const generateMetadata = pageTitle('menu', 'earnings');

export default function Page() {
  return <Earnings />;
}
