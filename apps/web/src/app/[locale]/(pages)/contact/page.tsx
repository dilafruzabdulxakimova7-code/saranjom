import { pageTitle } from '@/lib/metadata';
import { ContactPage } from '@/features/public/contact-page';

export const generateMetadata = pageTitle('nav', 'contact');

export default function Page() {
  return <ContactPage />;
}
