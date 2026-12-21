import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "https://beat.test", channel: "chrome" },
  projects: [
    { name: "Chromebook", use: { viewport: { width: 1366, height: 768 } } },
    { name: "phone", use: { viewport: { width: 375, height: 812 } } },
  ],
});
