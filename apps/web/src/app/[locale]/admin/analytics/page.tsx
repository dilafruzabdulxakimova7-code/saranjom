import { Analytics } from '@/features/admin/analytics';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'analytics');

export default function Page() {
  return <Analytics />;
}
