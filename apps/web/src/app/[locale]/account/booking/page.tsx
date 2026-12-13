import { pageTitle } from '@/lib/metadata';
import { BookingDetailPage } from '@/features/booking/detail';

export const generateMetadata = pageTitle('account', 'bookings');

export default function Page() {
  return <BookingDetailPage />;
}
