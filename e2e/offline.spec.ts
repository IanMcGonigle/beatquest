import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";

test("installs the shell, accepts an update and starts offline", async ({
  page,
  context,
}) => {
  const types: Record<string, string> = {
    ".js": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
  let updated = false;
  const server = createServer((req, res) => {
    const path = req.url === "/" ? "/index.html" : (req.url ?? "");
    if (!/^\/(assets\/)?[\w.-]+$/.test(path) || !types[extname(path)]) {
      res.writeHead(404).end();
      return;
    }
    try {
      let data = readFileSync("dist" + path);
      if (updated && path === "/sw.js")
        data = Buffer.from(
          data.toString().replace(/"[a-f0-9]{64}"/, '"test-update"'),
        );
      if (updated && path === "/index.html")
        data = Buffer.from(
          data.toString().replace("<title>Beat Quest", "<title>Updated"),
        );
      res.setHeader("Content-Type", types[extname(path)]!);
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw Error();
    const base = "http://127.0.0.1:" + address.port;
    await page.goto(base);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    updated = true;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await page.getByText("Update Beat Quest and reload").click();
    await expect(page).toHaveTitle("Updated");
    await context.setOffline(true);
    const offline = await context.newPage();
    await offline.goto(base + "/free-play");
    await expect(offline).toHaveTitle("Updated");
    await offline.getByText("Enable audio").click();
    await offline.getByText("Audio ready").waitFor();
    for (const kit of ["space", "electronic", "rock"]) {
      await offline.getByLabel("Sound kit").selectOption(kit);
      await expect(offline.getByLabel("Sound kit")).toHaveValue(kit);
      await offline.getByRole("button", { name: "Kick", exact: true }).click();
    }
    await offline.goto(base + "/settings");
    await expect(
      offline.getByRole("heading", { name: "Settings", exact: true }),
    ).toBeVisible();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
