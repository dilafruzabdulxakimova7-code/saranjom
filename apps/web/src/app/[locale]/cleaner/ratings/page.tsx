import { pageTitle } from '@/lib/metadata';
import { Ratings } from '@/features/cleaner/ratings';

export const generateMetadata = pageTitle('menu', 'ratings');

export default function Page() {
  return <Ratings />;
}
