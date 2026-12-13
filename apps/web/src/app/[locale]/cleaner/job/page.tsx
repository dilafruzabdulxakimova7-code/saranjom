import { pageTitle } from '@/lib/metadata';
import { BookingDetailPage } from '@/features/booking/detail';

export const generateMetadata = pageTitle('cleaner', 'jobs');

export default function Page() {
  return <BookingDetailPage />;
}
