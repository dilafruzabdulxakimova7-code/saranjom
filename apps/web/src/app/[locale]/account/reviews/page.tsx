import { pageTitle } from '@/lib/metadata';
import { MyReviews } from '@/features/account/reviews';

export const generateMetadata = pageTitle('menu', 'reviews');

export default function Page() {
  return <MyReviews />;
}
