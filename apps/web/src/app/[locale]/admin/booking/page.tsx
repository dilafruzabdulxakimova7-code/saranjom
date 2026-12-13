import { pageTitle } from '@/lib/metadata';
import { BookingDetailPage } from '@/features/booking/detail';

export const generateMetadata = pageTitle('admin', 'bookings');

export default function Page() {
  return <BookingDetailPage />;
}
