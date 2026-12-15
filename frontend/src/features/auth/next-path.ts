/** Only same-site paths may be used as a post-login destination (no open redirect). */
export function safeNext(value: string | null | undefined, fallback = '/account'): string {
  return value && /^\/(?!\/)[A-Za-z0-9\-_/]*(\?[A-Za-z0-9\-_=&]*)?$/.test(value) ? value : fallback;
}
