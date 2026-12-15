import { Customers } from '@/features/admin/users';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'customers');

export default function Page() {
  return <Customers />;
}
