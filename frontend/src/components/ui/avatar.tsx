import { avatarTone, initials } from './initials';

/** Decorative: the name is always written next to it. */
export function Avatar({ name, className = 'size-10 text-sm' }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full font-extrabold text-white ${avatarTone(name)} ${className}`}>
      {initials(name)}
    </span>
  );
}
