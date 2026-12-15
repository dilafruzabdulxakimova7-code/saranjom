import { pageTitle } from '@/lib/metadata';
import { Areas } from '@/features/cleaner/areas';

export const generateMetadata = pageTitle('menu', 'areas');

export default function Page() {
  return <Areas />;
}
