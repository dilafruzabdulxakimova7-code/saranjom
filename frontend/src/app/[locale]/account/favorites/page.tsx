import { pageTitle } from '@/lib/metadata';
import { Favorites } from '@/features/account/favorites';

export const generateMetadata = pageTitle('menu', 'favorites');

export default function Page() {
  return <Favorites />;
}
