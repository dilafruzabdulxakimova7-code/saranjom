import { describe, expect, it } from 'vitest';
import { documentImage, roomPhoto } from './art.mjs';

const isWebp = (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP';

describe('generated demo pictures', () => {
  it('are uploadable WEBP files', async () => {
    for (const picture of [await roomPhoto('m01', 'before'), await roomPhoto('m01', 'after'), await documentImage('Kimdir (demo)', 'Hujjat')]) {
      expect(isWebp(picture)).toBe(true);
      expect(picture.length).toBeLessThan(5 * 1024 * 1024);
    }
  });

  it('are identical on a second run, so uploading them again adds nothing', async () => {
    expect((await roomPhoto('m02', 'after')).equals(await roomPhoto('m02', 'after'))).toBe(true);
    expect((await documentImage('A (demo)', 'Hujjat')).equals(await documentImage('A (demo)', 'Hujjat'))).toBe(true);
  });

  it('differ from order to order and between before and after', async () => {
    const pictures = await Promise.all(['m01', 'm02', 'm03', 'm04', 'm05', 'm06'].flatMap((key) => [roomPhoto(key, 'before'), roomPhoto(key, 'after')]));
    expect(new Set(pictures.map((p) => p.toString('base64'))).size).toBe(pictures.length);
  });
});
