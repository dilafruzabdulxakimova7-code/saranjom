import { pageTitle } from '@/lib/metadata';
import { Suspense } from 'react';
import { Loading } from '@/components/ui/feedback';
import { RegisterForm } from '@/features/auth/register-form';

export const generateMetadata = pageTitle('auth', 'registerTitle');

export default function Page() {
  return <Suspense fallback={<Loading />}><RegisterForm /></Suspense>;
}
