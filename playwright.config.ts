import { defineConfig, devices } from "@playwright/test";

/** Two runs at once need two ports. */
const PORT = Number(process.env.PORT ?? 4317);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "line",
  timeout: 20_000,
  // A service worker would answer before the tests can.
  use: { serviceWorkers: "block", baseURL: `http://localhost:${PORT}`, locale: "ko-KR", timezoneId: "Asia/Seoul" },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort --bypass-lock`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: "android", use: { ...devices["Pixel 7"] } },
    { name: "iphone", use: { ...devices["iPhone 14"] } },
  ],
});
