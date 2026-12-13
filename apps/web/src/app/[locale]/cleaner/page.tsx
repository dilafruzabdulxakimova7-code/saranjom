import { pageTitle } from '@/lib/metadata';
import { Jobs } from '@/features/cleaner/jobs';

export const generateMetadata = pageTitle('cleaner', 'jobs');

export default function Page() {
  return <Jobs />;
}
