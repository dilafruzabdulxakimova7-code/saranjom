import { describe, expect, it } from 'vitest';
import { safeNext } from './next-path';

describe('safeNext', () => {
  it.each(['/book', '/account/booking/?id=abc-1', '/admin'])('keeps %s', (path) => expect(safeNext(path)).toBe(path));
  it.each(['//evil.example', 'https://evil.example', 'javascript:alert(1)', '/\\evil.example', '', null])('rejects %s', (path) =>
    expect(safeNext(path)).toBe('/account'),
  );
});
