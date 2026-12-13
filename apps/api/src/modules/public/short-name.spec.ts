import { describe, expect, it } from 'vitest';
import { shortName } from './short-name.js';

describe('shortName', () => {
  it('keeps the first name and an initial', () => {
    expect(shortName('Dilnoza Karimova')).toBe('Dilnoza K.');
    expect(shortName('  Aziz  ')).toBe('Aziz');
  });
  it('never drops the demo label', () => {
    expect(shortName('Aziza Rahimova (demo)')).toBe('Aziza R. (demo)');
  });
});
