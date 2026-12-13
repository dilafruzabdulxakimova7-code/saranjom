import { pageTitle } from '@/lib/metadata';
import { SecurityPage } from '@/features/security/security-page';

export const generateMetadata = pageTitle('menu', 'security');

export default function Page() {
  return <SecurityPage />;
}
