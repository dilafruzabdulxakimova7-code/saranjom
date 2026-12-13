import { pageTitle } from '@/lib/metadata';
import { Suspense } from 'react';
import { Loading } from '@/components/ui/feedback';
import { LoginForm } from '@/features/auth/login-form';

export const generateMetadata = pageTitle('auth', 'loginTitle');

export default function Page() {
  return <Suspense fallback={<Loading />}><LoginForm /></Suspense>;
}
