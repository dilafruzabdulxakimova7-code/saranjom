import { pageTitle } from '@/lib/metadata';
import { ProfilePage } from '@/features/account/profile';

export const generateMetadata = pageTitle('menu', 'profile');

export default function Page() {
  return <ProfilePage />;
}
