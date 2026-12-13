import { pageTitle } from '@/lib/metadata';
import { MyBookings } from '@/features/account/bookings';

export const generateMetadata = pageTitle('account', 'bookings');

export default function Page() {
  return <MyBookings />;
}
