import { describe, expect, it } from 'vitest';
import { withSettings, withoutSettings } from './web-env.mjs';

const file = 'NEXT_PUBLIC_API_URL=http://localhost:4000\r\nNEXT_PUBLIC_DEMO_LOGIN=false\r\n# izoh\r\nNEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\r\n';

describe('demo settings in the website env file', () => {
  it('adds what is missing, replaces what is there and leaves other lines alone', () => {
    const out = withSettings(file, { NEXT_PUBLIC_DEMO_LOGIN: 'true', NEXT_PUBLIC_DEMO_ADMIN_PASSWORD: 'x' });
    expect(out).toBe('NEXT_PUBLIC_API_URL=http://localhost:4000\nNEXT_PUBLIC_DEMO_LOGIN=true\n# izoh\nNEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nNEXT_PUBLIC_DEMO_ADMIN_PASSWORD=x\n');
  });

  it('changes nothing when run again', () => {
    const once = withSettings(file, { NEXT_PUBLIC_DEMO_LOGIN: 'true' });
    expect(withSettings(once, { NEXT_PUBLIC_DEMO_LOGIN: 'true' })).toBe(once);
  });

  it('removes only the named settings', () => {
    const filled = withSettings(file, { NEXT_PUBLIC_DEMO_ADMIN_PASSWORD: 'x' });
    const out = withoutSettings(filled, ['NEXT_PUBLIC_DEMO_LOGIN', 'NEXT_PUBLIC_DEMO_ADMIN_PASSWORD']);
    expect(out).toBe('NEXT_PUBLIC_API_URL=http://localhost:4000\n# izoh\nNEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\n');
  });
});
