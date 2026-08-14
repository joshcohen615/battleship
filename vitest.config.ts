import { defineConfig } from 'vitest/config';

/**
 * Kept separate from vite.config.ts: Vite 8 types its plugins against rolldown
 * while Vitest 3 still types them against rollup, so sharing one defineConfig
 * call fails to typecheck. Vitest transpiles TSX on its own, so the React
 * plugin is not needed here.
 */
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
