import { defineConfig, devices } from "@playwright/test";
import { lingkungan } from "./tests/e2e/lingkungan.mjs";
Object.assign(process.env, lingkungan);
const tampilan = /tampilan\.spec\.ts/;
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: process.env.CI ? 2 : 4, retries: 0, timeout: 45_000, expect: { timeout: 10_000 }, reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3100", locale: "id-ID", timezoneId: "Asia/Jakarta", trace: "retain-on-failure" },
  projects: [
    { name: "komputer", use: devices["Desktop Chrome"] },
    { name: "android", use: devices["Pixel 7"], testMatch: tampilan },
    { name: "iphone", use: devices["iPhone 15"], testMatch: tampilan },
  ],
  webServer: { command: "node scripts/server-uji.mjs", url: "http://localhost:3100/api/sehat", timeout: 90_000, reuseExistingServer: false },
});
