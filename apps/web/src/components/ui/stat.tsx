import type { LucideIcon } from 'lucide-react';
import { Link } from '@/components/link';

/** One headline number. `tone="dark"` marks the figure that matters most on the page. */
export function Stat({ label, value, hint, Icon, href, tone }: { label: string; value: string | number; hint?: string; Icon?: LucideIcon; href?: string; tone?: 'dark' | 'alert' }) {
  const dark = tone === 'dark';
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className={`text-sm font-semibold ${dark ? 'text-mint-200' : 'text-muted'}`}>{label}</span>
        {Icon && <Icon className={`size-5 shrink-0 ${dark ? 'text-gold-400' : tone === 'alert' ? 'text-danger' : 'text-emerald-600'}`} aria-hidden />}
      </span>
      <span className={`mt-2 block text-[clamp(1.125rem,6vw,1.5rem)] font-extrabold tabular-nums tracking-tight ${dark ? 'text-white' : tone === 'alert' ? 'text-danger' : 'text-emerald-900'}`}>{value}</span>
      {hint && <span className={`mt-0.5 block text-xs ${dark ? 'text-mint-200' : 'text-muted'}`}>{hint}</span>}
    </>
  );
  const look = `block min-w-0 rounded-card border p-3 min-[360px]:p-4 shadow-card ${dark ? 'border-emerald-900 bg-emerald-900' : 'border-line bg-white'}`;
  return <li>{href ? <Link href={href} className={`${look} card-link h-full`}>{body}</Link> : <div className={`${look} h-full`}>{body}</div>}</li>;
}
