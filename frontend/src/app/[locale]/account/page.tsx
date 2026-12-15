import { pageTitle } from '@/lib/metadata';
import { CustomerHome } from '@/features/account/dashboard';

export const generateMetadata = pageTitle('menu', 'dashboard');

export default function Page() {
  return <CustomerHome />;
}
