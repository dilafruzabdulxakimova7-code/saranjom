import { pageTitle } from '@/lib/metadata';
import { LegalPage } from '@/features/public/content-pages';

export const generateMetadata = pageTitle('legal', 'privacyTitle');

export default function Page() {
  return <LegalPage kind="privacy" />;
}
