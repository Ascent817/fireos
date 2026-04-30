import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
      exclude: [
        'dist/**',
        'prisma/**',
        'test/**',
        '**/*.dto.ts',
        '**/*.module.ts',
        '**/main.ts',
      ],
    },
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    exclude: ['test/**/*.e2e.spec.ts'],
  },
  resolve: {
    alias: {
      '@fireos/config': resolve(__dirname, '../../packages/config/src/index.ts'),
      '@fireos/crypto': resolve(__dirname, '../../packages/crypto/src/index.ts'),
      '@fireos/shared-types': resolve(__dirname, '../../packages/shared-types/src/index.ts'),
    },
  },
});
