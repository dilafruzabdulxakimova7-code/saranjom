'use client';
import { useState } from 'react';

/** One series only, so one hue and no legend. Passes the dataviz contrast and chroma checks on white. */
const INK = '#0d8567';

export interface ColumnPoint {
  key: string;
  /** Under the axis: short. */
  label: string;
  /** In the readout: complete. */
  long: string;
  value: number;
}

/** A round step so the gridlines carry readable numbers. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s * 4 >= max)!;
  return step * 4;
}

/** Columns over time. Hover, tap or focus a column to read its value. */
export function ColumnChart({ label, points, format, tick = format }: { label: string; points: ColumnPoint[]; format: (value: number) => string; tick?: (value: number) => string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const current = active === null ? null : points[active];
  // Room for about seven axis labels, always including the newest period.
  const every = Math.ceil(points.length / 7);
  return (
    <figure aria-label={label}>
      <div className="mb-2 min-h-6 text-sm" aria-live="polite">
        {current && <><strong className="tabular-nums text-ink">{format(current.value)}</strong> <span className="text-muted">· {current.long}</span></>}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        <div className="relative h-52 w-12 text-right text-[11px] tabular-nums text-muted" aria-hidden>
          {[4, 3, 2, 1, 0].map((i) => <span key={i} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${i * 25}%` }}>{tick((max / 4) * i)}</span>)}
        </div>
        <div className="relative h-52" onMouseLeave={() => setActive(null)}>
          {[4, 3, 2, 1, 0].map((i) => <span key={i} aria-hidden className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${i * 25}%` }} />)}
          <ul className="absolute inset-0 flex items-stretch gap-0.5">
            {points.map((p, i) => (
              <li key={p.key} className="min-w-0 flex-1">
                <button type="button" aria-label={`${p.long}: ${format(p.value)}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} onBlur={() => setActive(null)}
                  className={`flex size-full items-end justify-center rounded-md ${active === i ? 'bg-mint-50' : ''}`}>
                  <span className="relative block w-full max-w-6 rounded-t" style={{ height: `${(p.value / max) * 100}%`, minHeight: p.value ? 2 : 0, background: INK, opacity: active === null || active === i ? 1 : 0.55 }} />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <span />
        <ul className="mt-1.5 flex gap-0.5 text-[11px] tabular-nums text-muted" aria-hidden>
          {points.map((p, i) => <li key={p.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">{(points.length - 1 - i) % every === 0 && <span className={(points.length - 1 - i) % (every * 2) ? 'max-sm:hidden' : ''}>{p.label}</span>}</li>)}
        </ul>
      </div>
    </figure>
  );
}

/** Magnitude by name, largest first: the value is written beside each bar, so nothing hides behind a hover. */
export function RankedBars({ rows, format }: { rows: { label: string; value: number; detail?: string }[]; format?: (value: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">{r.label}</span>
            <span className="shrink-0 font-extrabold tabular-nums">{format ? format(r.value) : r.value}</span>
          </div>
          <span className="block h-2.5 rounded-r bg-sand" aria-hidden>
            <span className="block h-full rounded-r" style={{ width: `${(r.value / max) * 100}%`, background: INK }} />
          </span>
          {r.detail && <span className="mt-0.5 block text-xs text-muted">{r.detail}</span>}
        </li>
      ))}
    </ul>
  );
}
