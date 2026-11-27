import { defineConfig, devices } from "@playwright/test";

// E2E tests for the 13 PRD user stories (SRD NFR-MNT-03). Needs .env.local with Supabase keys.
export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: "http://localhost:3000", trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } }, // SRD NFR-A11Y-04: usable at 360px+
  ],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
  },
});
