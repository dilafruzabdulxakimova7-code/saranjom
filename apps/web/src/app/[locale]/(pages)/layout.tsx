import type { ReactNode } from 'react';

export default function PagesLayout({ children }: { children: ReactNode }) {
  return <div className="container-page py-8">{children}</div>;
}
