import { pageTitle } from '@/lib/metadata';
import { ProfilePage } from '@/features/account/profile';

export const generateMetadata = pageTitle('account', 'profile');

export default function Page() {
  return <ProfilePage />;
}
