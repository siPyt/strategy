import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    maxWorkers: 4,
    // Month-long campaigns and 96 field-drill runs simulate the world map hour by hour.
    testTimeout: 90000,
    coverage: {
      include: ['src/app/services/**/*.ts', 'src/app/models/**/*.ts'],
      thresholds: { lines: 80 },
    },
  },
});
