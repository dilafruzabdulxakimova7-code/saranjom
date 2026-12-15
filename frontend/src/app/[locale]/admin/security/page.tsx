import { SecurityPage } from '@/features/security/security-page';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'security');

export default function Page() {
  return <SecurityPage />;
}
