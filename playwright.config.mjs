import { defineConfig } from 'playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.mjs',
  forbidOnly: true,
  retries: 0,
  timeout: 30000,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/e2e.xml' }]],
  use: {
    browserName: process.env.PW_BROWSER || 'chromium',
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
    locale: 'pt-BR',
    // O servidor local usa HTTPS com certificado autoassinado de um dia (tests/e2e/server.mjs).
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
    // As capturas de falha são mascaradas pela fixture. Sem gravação de cookies/convites.
    trace: 'off', screenshot: 'off', video: 'off'
  }
});
