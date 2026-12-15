import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: false,
  plugins: [swc.vite({ module: { type: 'es6' }, jsc: { transform: { legacyDecorator: true, decoratorMetadata: true } } })],
  // One database is shared, so files run one after another.
  test: { include: ['test/**/*.int-spec.ts'], globalSetup: ['test/cleanup.ts'], fileParallelism: false, testTimeout: 30_000, hookTimeout: 60_000 },
});
