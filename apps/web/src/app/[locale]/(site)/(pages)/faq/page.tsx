import { pageTitle } from '@/lib/metadata';
import { FaqPage } from '@/features/public/content-pages';

export const generateMetadata = pageTitle('nav', 'faq');

export default function Page() {
  return <FaqPage />;
}
