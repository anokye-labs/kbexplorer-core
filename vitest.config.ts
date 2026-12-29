import { createRequire } from 'node:module';

import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);
const pkg = require('./package.json') as { version: string };

export default defineConfig({
  define: {
    __PKG_VERSION__: JSON.stringify(pkg.version),
  },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Floors measured on main. Never lower them; raise them when coverage rises.
      thresholds: {
        statements: 96,
        branches: 88,
        functions: 100,
        lines: 98,
        'src/jsonld.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/source.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  },
});
