import { MARK_SPARK, MARK_STROKE, WORDMARK } from './logo-paths';

/** Tile with the roof-into-S stroke and the spark. `inverted` for dark backgrounds. */
export function LogoMark({ className = 'size-9', inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill={inverted ? '#ddf3e9' : '#073e37'} />
      <path d={MARK_STROKE} fill="none" stroke={inverted ? '#073e37' : '#faf9f5'} strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d={MARK_SPARK} fill={inverted ? '#a8862f' : '#d9b75d'} />
    </svg>
  );
}

/** The drawn wordmark, so it never depends on a font being loaded. */
export function Wordmark({ className = 'h-4' }: { className?: string }) {
  return (
    <svg viewBox={`-1 0 ${WORDMARK.width + 2} 20`} className={`w-auto ${className}`} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round">
        {WORDMARK.parts.map((part, i) => <path key={i} d={part.d} transform={`translate(${part.x} 0)`} />)}
      </g>
    </svg>
  );
}

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${light ? 'text-white' : 'text-emerald-900'}`}>
      <LogoMark inverted={light} />
      {!compact && <Wordmark className="h-[15px]" />}
      <span className="sr-only">SARANJOM</span>
    </span>
  );
}
