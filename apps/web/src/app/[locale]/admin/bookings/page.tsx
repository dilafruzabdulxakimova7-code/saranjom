import { pageTitle } from '@/lib/metadata';
import { AdminBookings } from '@/features/admin/bookings';

export const generateMetadata = pageTitle('admin', 'bookings');

export default function Page() {
  return <AdminBookings />;
}
