import { defineConfig } from 'vitest/config'

// The tests import App.tsx (which contains JSX) but never render it — they call the
// pure domain methods directly. `jsx: 'automatic'` lets esbuild transform the JSX
// without a React global in scope, and the node environment is enough since there's
// no DOM access on the tested paths.
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
