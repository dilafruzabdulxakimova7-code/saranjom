'use client';

export interface TabItem<V extends string> { value: V; label: string; count?: number }

/** A row of filter buttons; the pressed one is the filter in use. Scrolls sideways on narrow screens. */
export function Tabs<V extends string>({ label, items, value, onChange }: { label: string; items: TabItem<V>[]; value: V; onChange: (value: V) => void }) {
  return (
    <div role="group" aria-label={label} className="scrollbar-none -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 py-1">
      {items.map((item) => (
        <button key={item.value} type="button" aria-pressed={value === item.value} onClick={() => onChange(item.value)}
          className={`btn shrink-0 ${value === item.value ? 'btn-primary' : 'btn-outline'}`}>
          {item.label}
          {!!item.count && <span className={`min-w-5 rounded-full px-1.5 text-[11px] font-extrabold ${value === item.value ? 'bg-gold-400 text-emerald-950' : 'bg-mint-100'}`}>{item.count}</span>}
        </button>
      ))}
    </div>
  );
}
