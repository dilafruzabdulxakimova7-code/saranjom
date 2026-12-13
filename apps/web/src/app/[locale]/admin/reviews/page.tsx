import { ReviewsAdmin } from '@/features/admin/reviews';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'ratingsAdmin');

export default function Page() {
  return <ReviewsAdmin />;
}
