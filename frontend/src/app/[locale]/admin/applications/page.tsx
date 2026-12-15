import { pageTitle } from '@/lib/metadata';
import { Applications } from '@/features/admin/applications';

export const generateMetadata = pageTitle('admin', 'applications');

export default function Page() {
  return <Applications />;
}
