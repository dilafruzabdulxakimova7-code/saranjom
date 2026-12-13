import type { ReactNode } from 'react';

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md">
      <div className="card !p-6 sm:!p-8">
        <h1 className="mb-5 text-2xl">{title}</h1>
        {children}
      </div>
    </div>
  );
}
