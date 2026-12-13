import { pageTitle } from '@/lib/metadata';
import { CleanerProfilePage } from '@/features/cleaner/profile';

export const generateMetadata = pageTitle('menu', 'profile');

export default function Page() {
  return <CleanerProfilePage />;
}
