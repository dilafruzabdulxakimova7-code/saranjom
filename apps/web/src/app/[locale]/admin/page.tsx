import { AdminHome } from '@/features/admin/dashboard';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'dashboard');

export default function Page() {
  return <AdminHome />;
}
