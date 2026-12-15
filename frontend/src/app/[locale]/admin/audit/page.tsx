import { pageTitle } from '@/lib/metadata';
import { Audit } from '@/features/admin/audit';

export const generateMetadata = pageTitle('admin', 'audit');

export default function Page() {
  return <Audit />;
}
