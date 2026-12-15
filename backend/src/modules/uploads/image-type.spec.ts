import { describe, expect, it } from 'vitest';
import { detectImage } from './image-type.js';

const pad = (bytes: number[] | string) => Buffer.concat([Buffer.from(bytes as never), Buffer.alloc(16)]);

describe('detectImage', () => {
  it('recognises jpeg, png and webp', () => {
    expect(detectImage(pad([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe('jpg');
    expect(detectImage(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe('png');
    expect(detectImage(Buffer.from('RIFF0000WEBPVP8 ....'))?.ext).toBe('webp');
  });
  it.each(['<svg xmlns="x"><script/></svg>', '<!doctype html><html></html>', 'GIF89a......', 'MZ..........'])('rejects %s', (content) => {
    expect(detectImage(Buffer.from(content))).toBeNull();
  });
  it('rejects an empty or truncated file', () => {
    expect(detectImage(Buffer.alloc(0))).toBeNull();
    expect(detectImage(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
  });
});
