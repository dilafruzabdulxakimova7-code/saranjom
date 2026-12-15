import { pageTitle } from '@/lib/metadata';
import { MyBookings } from '@/features/account/bookings';

export const generateMetadata = pageTitle('menu', 'orders');

export default function Page() {
  return <MyBookings />;
}
