import { pageTitle } from '@/lib/metadata';
import { Earnings } from '@/features/cleaner/earnings';

export const generateMetadata = pageTitle('cleaner', 'earnings');

export default function Page() {
  return <Earnings />;
}
