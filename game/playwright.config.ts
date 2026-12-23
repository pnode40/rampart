// Playwright runs tests/integration/ against dist-single/index.html, opened from
// disk: no dev server and no port (npm run test:e2e builds it first).
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/integration',
  forbidOnly: !!process.env.CI,
  use: {
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      // PAGE_SHOT_BROWSER names a browser to use; unset, Playwright uses its own.
      executablePath: process.env.PAGE_SHOT_BROWSER || undefined,
      // WebGL in software (SwiftShader), so a check draws the same with a GPU or none. For checks only.
      args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'],
    },
  },
});
