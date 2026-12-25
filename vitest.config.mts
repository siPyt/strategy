import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: ['src/app/services/**/*.ts', 'src/app/models/**/*.ts'],
      thresholds: { lines: 80 },
    },
  },
});
