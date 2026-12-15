import { describe, expect, it } from 'vitest';
import { avatarTone, initials } from './initials';

describe('avatars made from names', () => {
  it('take the first letters of the first two words and skip labels in brackets', () => {
    expect(initials('Malika Tosheva (demo)')).toBe('MT');
    expect(initials('Malika T. (demo)')).toBe('MT');
    expect(initials('  sardor ')).toBe('S');
    expect(initials('Шахло Мирзаева')).toBe('ШМ');
    expect(initials('')).toBe('?');
  });

  it('give one person the same colour everywhere and different people different ones', () => {
    expect(avatarTone('Malika Tosheva (demo)')).toBe(avatarTone('Malika T. (demo)'));
    const demo = ['Malika Tosheva', 'Sardor Umarov', 'Zilola Ergasheva', 'Rustam Qodirov', 'Feruza Abdullayeva', 'Shahlo Mirzayeva'];
    expect(new Set(demo.map(avatarTone)).size).toBeGreaterThanOrEqual(4);
  });
});
