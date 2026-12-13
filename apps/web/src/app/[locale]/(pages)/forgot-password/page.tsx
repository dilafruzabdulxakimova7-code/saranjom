import { pageTitle } from '@/lib/metadata';
import { Suspense } from 'react';
import { Loading } from '@/components/ui/feedback';
import { ForgotForm } from '@/features/auth/forgot-form';

export const generateMetadata = pageTitle('auth', 'resetTitle');

export default function Page() {
  return <Suspense fallback={<Loading />}><ForgotForm /></Suspense>;
}
