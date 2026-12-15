import { pageTitle } from '@/lib/metadata';
import { PaymentsPage } from '@/features/payments/payments-page';

export const generateMetadata = pageTitle('menu', 'payments');

export default function Page() {
  return <PaymentsPage />;
}
