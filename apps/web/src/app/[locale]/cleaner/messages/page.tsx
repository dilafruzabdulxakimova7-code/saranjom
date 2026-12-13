import { pageTitle } from '@/lib/metadata';
import { MessagesPage } from '@/features/messages/inbox';

export const generateMetadata = pageTitle('menu', 'messages');

export default function Page() {
  return <MessagesPage />;
}
