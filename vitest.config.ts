import { defineConfig, configDefaults } from 'vitest/config';
import { resolve } from 'node:path';
export default defineConfig({resolve:{alias:{'@':resolve(__dirname,'src')}},test:{exclude:[...configDefaults.exclude,'tests/e2e.spec.ts'],testTimeout:30000}});
