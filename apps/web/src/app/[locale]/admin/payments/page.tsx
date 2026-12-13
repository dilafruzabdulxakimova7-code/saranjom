import { PaymentsPage } from '@/features/payments/payments-page';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'payments');

export default function Page() {
  return <PaymentsPage admin />;
}
