import { buildWorker } from "./scripts/offline";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
export default defineConfig({
  plugins: [
    react(),
    { name: "offline-shell", apply: "build", closeBundle: buildWorker },
  ],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.tsx", "src/**/*.test.ts"],
  },
});
