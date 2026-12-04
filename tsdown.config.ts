import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: { cli: 'src/cli/main.ts' },
  outDir: 'dist',
  platform: 'node',
  target: 'node22',
  format: 'esm',
  fixedExtension: false,
  clean: false,
  deps: { alwaysBundle: ['commander'], onlyBundle: ['commander'] },
});
