import { pageTitle } from '@/lib/metadata';
import { Jobs } from '@/features/cleaner/jobs';

export const generateMetadata = pageTitle('menu', 'jobs');

export default function Page() {
  return <Jobs />;
}
