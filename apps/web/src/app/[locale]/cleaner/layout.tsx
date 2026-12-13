import type { ReactNode } from 'react';
import { CleanerLayout } from '@/features/cleaner/layout';

export default function Layout({ children }: { children: ReactNode }) {
  return <CleanerLayout>{children}</CleanerLayout>;
}
