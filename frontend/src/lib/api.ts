import { config } from './config';
import { supabase } from './supabase';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  anonymous?: boolean;
}

export async function api<T = void>(path: string, { method = 'GET', body, form, anonymous }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!anonymous) {
    const { data } = await supabase.auth.getSession();
    if (data.session) headers.authorization = `Bearer ${data.session.access_token}`;
  }
  if (body !== undefined) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal: AbortSignal.timeout(90_000), // a sleeping free server needs up to about a minute
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'network');
  }

  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && !anonymous) await supabase.auth.signOut({ scope: 'local' });
    throw new ApiError(response.status, payload?.code ?? 'unknown', payload ?? {});
  }
  return payload as T;
}
