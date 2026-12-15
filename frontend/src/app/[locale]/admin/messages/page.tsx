import { pageTitle } from '@/lib/metadata';
import { ContactMessages } from '@/features/admin/messages';

export const generateMetadata = pageTitle('admin', 'messages');

export default function Page() {
  return <ContactMessages />;
}
