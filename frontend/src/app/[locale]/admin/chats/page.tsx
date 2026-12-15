import { MessagesPage } from '@/features/messages/inbox';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'chats');

export default function Page() {
  return <MessagesPage />;
}
