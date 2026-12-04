import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:7072';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.pw.ts',
  use: { baseURL },
  webServer: {
    command: 'node web/dev.mjs',
    url: baseURL,
    reuseExistingServer: false,
  },
});
