import { ProfilePage } from '@/features/account/profile';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'profile');

export default function Page() {
  return <ProfilePage />;
}
