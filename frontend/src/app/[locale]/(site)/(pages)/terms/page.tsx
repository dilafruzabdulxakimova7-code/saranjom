import { pageTitle } from '@/lib/metadata';
import { LegalPage } from '@/features/public/content-pages';

export const generateMetadata = pageTitle('legal', 'termsTitle');

export default function Page() {
  return <LegalPage kind="terms" />;
}
