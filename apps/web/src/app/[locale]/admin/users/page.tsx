import { pageTitle } from '@/lib/metadata';
import { Users } from '@/features/admin/users';

export const generateMetadata = pageTitle('admin', 'users');

export default function Page() {
  return <Users />;
}
