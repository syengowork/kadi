import { defineConfig, devices } from "@playwright/test";

const E2E_PORT = process.env.PLAYWRIGHT_PORT ?? "3005";
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${E2E_PORT}`;
const ALL_BROWSERS = process.env.PW_ALL_BROWSERS === "1";

const CHROMIUM_WEBGL_ARGS = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-webgl",
  "--ignore-gpu-blocklist"
];

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: {
    timeout: 12_000
  },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "../../playwright-report" }]
  ],
  outputDir: "../../test-results",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        launchOptions: { args: CHROMIUM_WEBGL_ARGS }
      }
    },
    {
      name: "mobile-375",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
        launchOptions: { args: CHROMIUM_WEBGL_ARGS }
      }
    },
    ...(ALL_BROWSERS
      ? [
          {
            name: "desktop-firefox",
            use: { ...devices["Desktop Firefox"] }
          },
          {
            name: "desktop-webkit",
            use: { ...devices["Desktop Safari"] }
          }
        ]
      : [])
  ],
  webServer: {
    command: `npx next start -p ${E2E_PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000
  }
});