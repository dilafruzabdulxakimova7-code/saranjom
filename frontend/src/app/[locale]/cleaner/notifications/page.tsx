import { pageTitle } from '@/lib/metadata';
import { Notifications } from '@/features/notifications/list';

export const generateMetadata = pageTitle('menu', 'notifications');

export default function Page() {
  return <Notifications />;
}
