import { pageTitle } from '@/lib/metadata';
import { Schedule } from '@/features/cleaner/schedule';

export const generateMetadata = pageTitle('menu', 'schedule');

export default function Page() {
  return <Schedule />;
}
