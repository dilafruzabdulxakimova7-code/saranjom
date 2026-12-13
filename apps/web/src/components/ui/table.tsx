import type { ReactNode } from 'react';

export interface Column<T> { header: string; cell: (row: T) => ReactNode; align?: 'right' }

/**
 * A table on wide screens, a stack of labelled cards on phones; one set of markup for both.
 * The roles keep it a table for screen readers after the CSS changes its layout.
 */
export function DataTable<T>({ label, columns, rows, rowKey }: { label: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string | number }) {
  return (
    <div className="md:overflow-x-auto md:rounded-card md:border md:border-line md:bg-white md:shadow-card">
      <table role="table" aria-label={label} className="w-full text-sm max-md:block">
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row" className="border-b border-line text-left">
            {columns.map((c) => <th key={c.header} role="columnheader" scope="col" className={`px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-muted ${c.align === 'right' ? 'text-right' : ''}`}>{c.header}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-md:block max-md:space-y-3 md:divide-y md:divide-line">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row" className="max-md:block max-md:rounded-card max-md:border max-md:border-line max-md:bg-white max-md:p-4 max-md:shadow-card md:hover:bg-mint-50">
              {columns.map((c, i) => (
                <td key={c.header} role="cell" data-label={c.header}
                  className={`max-md:flex max-md:items-center max-md:justify-between max-md:gap-3 max-md:py-1 md:px-4 md:py-3 ${i ? 'max-md:before:shrink-0 max-md:before:text-muted max-md:before:content-[attr(data-label)]' : 'max-md:font-bold'} ${c.align === 'right' ? 'md:text-right' : ''}`}>
                  <span className={`min-w-0 ${i ? 'max-md:text-right' : ''}`}>{c.cell(row)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
