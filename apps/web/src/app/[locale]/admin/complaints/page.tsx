import { pageTitle } from '@/lib/metadata';
import { ComplaintsAdmin } from '@/features/admin/complaints';

export const generateMetadata = pageTitle('admin', 'complaints');

export default function Page() {
  return <ComplaintsAdmin />;
}
