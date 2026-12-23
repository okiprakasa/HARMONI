import { defineConfig, devices } from "@playwright/test";
import { ALAMAT, lingkungan } from "./tests/e2e/lingkungan.mjs";
Object.assign(process.env, lingkungan);
const tampilan = /tampilan\.spec\.ts/;
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: process.env.CI ? 2 : process.env.PORT_UJI ? 3 : 4, retries: 0, timeout: 45_000, expect: { timeout: 10_000 }, reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: ALAMAT, locale: "id-ID", timezoneId: "Asia/Jakarta", trace: "retain-on-failure", actionTimeout: 10_000, navigationTimeout: 15_000 },
  projects: [
    { name: "komputer", use: devices["Desktop Chrome"] },
    { name: "android", use: devices["Pixel 7"], testMatch: tampilan },
    { name: "iphone", use: devices["iPhone 15"], testMatch: tampilan },
  ],
  webServer: { command: "node scripts/server-uji.mjs", url: `${ALAMAT}/api/sehat`, timeout: 90_000, reuseExistingServer: false },
});
