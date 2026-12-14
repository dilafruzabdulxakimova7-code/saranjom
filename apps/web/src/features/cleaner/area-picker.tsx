'use client';
import { useCatalog } from '@/lib/catalog';
import { useLocalized } from '@/lib/format';

export function AreaPicker({ legend, value, onChange }: { legend: string; value: string[]; onChange: (ids: string[]) => void }) {
  const name = useLocalized();
  const areas = useCatalog().data?.areas ?? [];
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
        {areas.map((a) => {
          const checked = value.includes(a.id);
          return (
            <label key={a.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${checked ? 'border-emerald-600 bg-mint-50' : 'border-line bg-white'}`}>
              <input type="checkbox" className="size-4 accent-emerald-800" checked={checked} onChange={() => onChange(checked ? value.filter((id) => id !== a.id) : [...value, a.id])} />
              <span className="min-w-0 break-words">{name(a)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
