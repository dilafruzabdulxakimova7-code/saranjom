import { pageTitle } from '@/lib/metadata';
import { CleanerHome } from '@/features/cleaner/dashboard';

export const generateMetadata = pageTitle('menu', 'dashboard');

export default function Page() {
  return <CleanerHome />;
}
