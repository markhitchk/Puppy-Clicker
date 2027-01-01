import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./private/e2e",
  testIgnore: "**/safari-touch.spec.js",
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    launchOptions: process.env.PUPPY_CHROMIUM_PATH
      ? {
          executablePath: process.env.PUPPY_CHROMIUM_PATH,
          args: [
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--single-process",
            "--no-zygote",
          ],
        }
      : {},
  },
  webServer: {
    command: "PUPPY_E2E_FIXTURE=1 node private/scripts/e2e-web-server.mjs --port 4173 --host 127.0.0.1",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
