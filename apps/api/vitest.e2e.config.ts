import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.e2e.spec.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    // Run e2e tests serially — they share a database
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
  },
  resolve: {
    alias: {
      '@fireos/config': resolve(__dirname, '../../packages/config/src/index.ts'),
      '@fireos/crypto': resolve(__dirname, '../../packages/crypto/src/index.ts'),
      '@fireos/shared-types': resolve(__dirname, '../../packages/shared-types/src/index.ts'),
    },
  },
});
