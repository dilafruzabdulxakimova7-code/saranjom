// The one gate in front of demo data: it is written to, or removed from, a local development
// database and nothing else. Every demo command calls this before it opens a connection.

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function requireLocal(name, value, protocols) {
  let url = null;
  try {
    url = new URL(value);
  } catch {
    // Handled below: an address that cannot be read is not known to be local.
  }
  // The value itself is never put in a message: a database address carries a password.
  // `?host=` and `?hostaddr=` silently replace the host a Postgres client connects to.
  if (!url || !protocols.includes(url.protocol) || !LOCAL_HOSTS.has(url.hostname) || url.searchParams.has('host') || url.searchParams.has('hostaddr')) {
    throw new Error(`Demo data is refused: ${name} does not point at this computer. Demo accounts have published passwords and belong only in the local Supabase.`);
  }
}

export function assertDemoTarget({ supabaseUrl, databaseUrl, nodeEnv }) {
  if (nodeEnv === 'production') throw new Error('Demo data is refused while NODE_ENV=production.');
  requireLocal('SUPABASE_URL', supabaseUrl, ['http:', 'https:']);
  requireLocal('DATABASE_URL', databaseUrl, ['postgres:', 'postgresql:']);
}
