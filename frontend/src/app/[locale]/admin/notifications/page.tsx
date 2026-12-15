import { Notifications } from '@/features/notifications/list';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'notifications');

export default function Page() {
  return <Notifications />;
}
