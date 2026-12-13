import { pageTitle } from '@/lib/metadata';
import { Suspense } from 'react';
import { Loading } from '@/components/ui/feedback';
import { ServiceDetails } from '@/features/services/service-details';

export const generateMetadata = pageTitle('nav', 'services');

export default function Page() {
  return <Suspense fallback={<Loading />}><ServiceDetails /></Suspense>;
}
