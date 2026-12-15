// NEXT_PUBLIC_* values are inlined at build time and visible to everyone: publishable values only.
export const config = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, ''),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321',
  // Fails closed at the first request if unset; a placeholder keeps the static build working.
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'missing-publishable-key',
};
