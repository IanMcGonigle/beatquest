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
  await expect(page.getByText("Snare", { exact: true })).toBeVisible();
  await page.getByText("Settings").click();
  await page
    .getByRole("checkbox", { name: "Show drum names in Free Play" })
    .uncheck();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Show drum names in Free Play" }),
  ).not.toBeChecked();
  await page.goto("/free-play");
  await expect(
    page.getByRole("button", { name: "Snare", exact: true }),
  ).toHaveText("7");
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
  await page.getByRole("button", { name: "Snare", exact: true }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Mute audio").check();
  await page.getByLabel("Velocity sensitivity").selectOption("hard");
  await page
    .getByRole("button", { name: "Preview snare", exact: true })
    .click();
  await page.reload();
  await expect(page.getByLabel("Mute audio")).toBeChecked();
  await expect(page.getByLabel("Velocity sensitivity")).toHaveValue("hard");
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

test("choose a sound kit and keep it after reload", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Choose Space Kit" }).click();
  await expect(
    page.getByRole("button", { name: "Preview kick in Space Kit" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Preview kick in Space Kit" }).click();
  await page.reload();
  await expect(
    page.getByRole("article").filter({ hasText: "Space Kit" }),
  ).toContainText("Selected kit");
  await page.getByRole("button", { name: "Enable audio" }).click();
  await expect(
    page.getByRole("button", { name: "Preview kick in Space Kit" }),
  ).toBeEnabled();
});

test("Free Play strikes, remapping and sound controls", async ({
  page,
}, info) => {
  await page.goto("/free-play");
  await expect(page.getByText(/MIDI disconnected/)).toBeVisible();
  await expect(page.locator(".pad")).toHaveCount(12);
  if (info.project.name === "Chromebook") {
    await expect(page.locator(".studio")).toBeInViewport({ ratio: 1 });
  }
  await page.getByText("Enable audio").click();
  await page.getByText("Audio ready").waitFor();
  await page.keyboard.down("f");
  await page.keyboard.down("f");
  await page.keyboard.up("f");
  await page.getByRole("button", { name: "Kick", exact: true }).click();
  const session = page.locator(".session");
  await expect(session).toContainText("2 hits");
  await page.getByText("Change keys").click();
  await page.getByRole("textbox", { name: "Snare", exact: true }).press("b");
  await expect(session).toContainText("2 hits");
  await page.getByText("Save keys").click();
  await page.getByText("Show keys").click();
  await expect(
    page.getByRole("button", { name: "Snare", exact: true }),
  ).toContainText("B");
  await page.keyboard.press("f");
  await page.keyboard.press("b");
  await expect(session).toContainText("3 hits");
  await page.getByLabel("Sound kit").selectOption("space");
  await expect(page.getByLabel("Sound kit")).toHaveValue("space");
  await page.getByRole("slider").press("Home");
  await expect(page.getByText("Volume is zero")).toBeVisible();
  await page.getByRole("button", { name: "Mute", exact: true }).click();
  await expect(page.getByText("Audio muted")).toBeVisible();
  await page.reload();
  await page.keyboard.press("b");
  await expect(session).toContainText("1 hit");
});
