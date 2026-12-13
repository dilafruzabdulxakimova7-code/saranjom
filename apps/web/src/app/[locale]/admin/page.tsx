import { pageTitle } from '@/lib/metadata';
import { Analytics } from '@/features/admin/analytics';

export const generateMetadata = pageTitle('admin', 'overview');

export default function Page() {
  return <Analytics />;
}
