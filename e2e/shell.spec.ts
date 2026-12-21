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
  await page.getByRole("checkbox").uncheck();
  await page.reload();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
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

test("edit a default kit and reload the saved notes", async ({ page }) => {
  await page.goto("/settings");
  await page.getByText("Edit notes").click();
  await page.getByLabel("Kick", { exact: true }).fill("70, 71");
  await page.getByText("Save notes").click();
  await page.getByText("Kit saved!", { exact: false }).waitFor();
  await page.reload();
  await page.getByText("Edit notes").click();
  await expect(page.getByLabel("Kick", { exact: true })).toHaveValue("70, 71");
});
