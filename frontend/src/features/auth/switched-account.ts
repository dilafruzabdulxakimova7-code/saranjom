/** True when what is cached belongs to an account that is no longer the signed-in one. */
export function leavesAccount(event: string, previous: string | null, next: string | null): boolean {
  return event === 'SIGNED_OUT' || (previous !== null && previous !== next);
}
