'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Link } from '@/components/link';

/** Side navigation on desktop, a scrollable tab strip on phones. */
export function DashboardShell({ label, links, children }: { label: string; links: [string, string][]; children: ReactNode }) {
  const path = usePathname().replace(/^\/(uz|ru)/, '').replace(/\/$/, '');
  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[14rem_1fr]">
      <nav aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:self-start lg:px-0">
        {links.map(([href, text]) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}
            className={`btn shrink-0 lg:!justify-start ${path === href ? 'btn-primary' : 'btn-ghost border border-line bg-white lg:border-0 lg:bg-transparent'}`}>
            {text}
          </Link>
        ))}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
