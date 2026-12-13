import { pageTitle } from '@/lib/metadata';
import { Announcements } from '@/features/admin/announcements';

export const generateMetadata = pageTitle('admin', 'announcements');

export default function Page() {
  return <Announcements />;
}
