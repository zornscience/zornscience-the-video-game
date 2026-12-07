import { defineConfig } from 'vitest/config';

// base './' keeps every asset URL relative, so the built folder works from
// any nested path (for example /games/zornscience/) with no server rewrites.
// `--mode check` (npm run build:check) is the browser check's own build: only
// it keeps the ?debug=1 inspection hook and the scripted player.
export default defineConfig(({ mode }) => ({
  base: './',
  define: {
    'import.meta.env.VITE_DEBUG_HOOK': JSON.stringify(mode === 'check' ? '1' : ''),
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
