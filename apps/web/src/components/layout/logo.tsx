/** Original mark: a house outline with a sparkle for cleanliness. */
export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="#0b4f3c" />
      <path d="M10 23.5 24 12l14 11.5V36a2.5 2.5 0 0 1-2.5 2.5h-23A2.5 2.5 0 0 1 10 36Z" fill="none" stroke="#dcf3e7" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 21c.9 5 2.8 6.9 7.8 7.8-5 .9-6.9 2.8-7.8 7.8-.9-5-2.8-6.9-7.8-7.8 5-.9 6.9-2.8 7.8-7.8Z" fill="#d9b45b" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className={`text-lg font-extrabold tracking-[0.14em] ${light ? 'text-white' : 'text-emerald-900'}`}>SARANJOM</span>
    </span>
  );
}
