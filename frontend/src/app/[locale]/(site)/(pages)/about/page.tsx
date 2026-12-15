import { pageTitle } from '@/lib/metadata';
import { AboutPage } from '@/features/public/content-pages';

export const generateMetadata = pageTitle('nav', 'about');

export default function Page() {
  return <AboutPage />;
}
