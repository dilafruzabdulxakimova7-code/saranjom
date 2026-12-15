import { pageTitle } from '@/lib/metadata';
import { ApplicationPage } from '@/features/cleaner/application';

export const generateMetadata = pageTitle('account', 'becomeCleaner');

export default function Page() {
  return <ApplicationPage />;
}
