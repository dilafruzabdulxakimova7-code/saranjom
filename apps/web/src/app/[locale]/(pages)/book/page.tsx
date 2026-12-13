import { pageTitle } from '@/lib/metadata';
import { Wizard } from '@/features/booking/wizard';

export const generateMetadata = pageTitle('book', 'title');

export default function Page() {
  return <Wizard />;
}
