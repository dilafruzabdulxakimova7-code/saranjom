import { pageTitle } from '@/lib/metadata';
import { SettingsAdmin } from '@/features/admin/settings';

export const generateMetadata = pageTitle('admin', 'settings');

export default function Page() {
  return <SettingsAdmin />;
}
