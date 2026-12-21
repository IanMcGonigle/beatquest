import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.route("https://beat.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      path:
        "dist" + (route.request().isNavigationRequest() ? "/index.html" : path),
    });
  });
});
test("explore the silent kit and save a display preference", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("img")).toHaveJSProperty("complete", true);
  expect(
    await page
      .locator("img")
      .evaluate((img) => (img as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByText("Start Free Play").click();
  await expect(page.getByText("Snare")).toBeVisible();
  await page.getByText("Settings").click();
  await page
    .getByRole("checkbox", { name: "Show drum names in Free Play" })
    .uncheck();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Show drum names in Free Play" }),
  ).not.toBeChecked();
  await page.goto("/free-play");
  await expect(page.getByRole("button", { name: "Snare" })).toHaveText("7");
  await expect(page.getByRole("status")).toContainText("Audio off");
});

test("MIDI permission is opt-in and denial leaves navigation usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async (options: MIDIOptions) => {
        if (options.sysex !== false)
          throw new Error("Unexpected SysEx request");
        throw new DOMException("Blocked", "NotAllowedError");
      },
    });
  });
  await page.goto("/settings");
  await expect(page.getByText("not requested")).toBeVisible();
  await page.getByRole("button", { name: "Enable MIDI" }).click();
  await expect(page.getByRole("alert")).toContainText("blocked");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.goBack();
  await expect(page.getByRole("alert")).toContainText("blocked");
});

test("enable audio and adjust its settings", async ({ page }) => {
  await page.goto("/free-play");
  await page.getByRole("button", { name: "Enable audio" }).click();
  await expect(page.getByRole("status")).toContainText("Audio running");
  await page.getByRole("button", { name: "Snare" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Mute audio").check();
  await page.getByLabel("Velocity sensitivity").selectOption("hard");
  await page.getByRole("button", { name: "Preview snare" }).click();
  await page.reload();
  await expect(page.getByLabel("Mute audio")).toBeChecked();
  await expect(page.getByLabel("Velocity sensitivity")).toHaveValue("hard");
});
