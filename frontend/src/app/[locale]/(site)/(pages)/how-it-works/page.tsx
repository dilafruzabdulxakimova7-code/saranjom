import { pageTitle } from '@/lib/metadata';
import { HowPage } from '@/features/public/content-pages';

export const generateMetadata = pageTitle('nav', 'how');

export default function Page() {
  return <HowPage />;
}
