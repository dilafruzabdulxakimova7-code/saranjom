import { pageTitle } from '@/lib/metadata';
import { Wizard } from '@/features/booking/wizard';

export const generateMetadata = pageTitle('book', 'title');

export default function Page() {
  return (
    <div className="container-page py-8 sm:py-12">
      <Wizard />
    </div>
  );
}
