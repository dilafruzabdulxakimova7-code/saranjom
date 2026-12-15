// There are no profile photos, so people are told apart by their initials and a colour.
export const initials = (name: string) =>
  name.split(/\s+/).filter((word) => /^\p{L}/u.test(word)).slice(0, 2).map((word) => word[0]).join('').toUpperCase() || '?';

// Dark enough for white text.
const TONES = ['bg-emerald-900', 'bg-sky-800', 'bg-rose-800', 'bg-amber-800', 'bg-violet-800', 'bg-cyan-800', 'bg-fuchsia-800', 'bg-slate-700'];

/** By initials, so "Malika Tosheva" and the public "Malika T." look the same. */
export function avatarTone(name: string): string {
  let hash = 2166136261;
  for (const ch of initials(name)) hash = Math.imul(hash ^ ch.codePointAt(0)!, 16777619);
  return TONES[(hash >>> 16) % TONES.length]!;
}
