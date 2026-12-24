import { defineConfig } from "@playwright/test";

const PORT = 8788;
// Without a graphics card, Chrome draws the 3D scenes on the processor when it is told to.
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const executablePath = process.env.PLAYWRIGHT_CHROME_EXECUTABLE;

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.mjs",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1280, height: 720 } },
  // The same server software as Cloudflare: the Worker, the headers, and the page for missing addresses are all real.
  webServer: {
    command: `npx wrangler dev --ip 127.0.0.1 --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/robots.txt`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  // `npm test` runs Chromium. GitHub also runs the other two.
  projects: [
    { name: "chromium", use: { browserName: "chromium", launchOptions: { args, executablePath } } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
