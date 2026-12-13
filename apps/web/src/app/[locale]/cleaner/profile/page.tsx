import { pageTitle } from '@/lib/metadata';
import { CleanerSettings } from '@/features/cleaner/settings';

export const generateMetadata = pageTitle('cleaner', 'profile');

export default function Page() {
  return <CleanerSettings />;
}
