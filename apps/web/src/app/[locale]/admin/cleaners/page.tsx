import { Cleaners } from '@/features/admin/cleaners';
import { pageTitle } from '@/lib/metadata';

export const generateMetadata = pageTitle('menu', 'cleaners');

export default function Page() {
  return <Cleaners />;
}
