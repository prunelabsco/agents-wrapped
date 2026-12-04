import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  base: './',
  plugins: [
    react(),
    {
      name: 'release-licenses',
      apply: 'build',
      generateBundle() {
        for (const [filename, packagePath] of [
          [
            'archiv​​o-OFL.txt'.replaceAll('\u200b', ''),
            '@fontsource-variable/archivo/LICENSE',
          ],
          [
            'jetbrains-mono-OFL.txt',
            '@fontsource-variable/jetbrains-mono/LICENSE',
          ],
          ['commander-MIT.txt', 'commander/LICENSE'],
        ] as const) {
          this.emitFile({
            type: 'asset',
            fileName: `licenses/${filename}`,
            source: readFileSync(
              new URL(`../node_modules/${packagePath}`, import.meta.url),
            ),
          });
        }

        const pkg = JSON.parse(
          readFileSync(
            new URL('../node_modules/mediabunny/package.json', import.meta.url),
            'utf8',
          ),
        ) as { version: string };
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/mediabunny-source.txt',
          source: [
            `Mediabunny ${pkg.version} is licensed under MPL-2.0. See bundled.md for its license.`,
            'The original source is available under src/ in the Mediabunny package:',
            `https://registry.npmjs.org/mediabunny/-/mediabunny-${pkg.version}.tgz`,
            '',
          ].join('\n'),
        });
      },
    },
  ],
  server: { host: '127.0.0.1', port: 7072, strictPort: true },
  build: {
    outDir: '../dist/web',
    emptyOutDir: true,
    copyPublicDir: false,
    license: { fileName: 'licenses/bundled.md' },
  },
});
