import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Month-long campaigns simulate every army on the world map hour by hour.
    testTimeout: 30000,
    coverage: {
      include: ['src/app/services/**/*.ts', 'src/app/models/**/*.ts'],
      thresholds: { lines: 80 },
    },
  },
});
