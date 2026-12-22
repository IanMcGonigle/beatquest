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
    await page.getByText("Full screen", { exact: true }).click();
    await page.getByText("Exit full screen").click();
  }
  await page.getByText("Enable audio").click();
  await page.getByText("Audio ready").waitFor();
  await page.keyboard.down("f");
  await page.keyboard.down("f");
  await page.keyboard.up("f");
  await page.getByRole("button", { name: "Kick", exact: true }).click();
  const session = page.locator(".session");
  await expect(session).toContainText("2 hits");
  await page.getByRole("button", { name: "Change keys" }).click();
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
  await page.getByText("Show keys").click();
  await expect(
    page.getByRole("button", { name: "Snare", exact: true }),
  ).toContainText("B");
  await page.keyboard.press("b");
  await expect(session).toContainText("1 hit");
});

test("Free Play follows MIDI connection and unplugging", async ({ page }) => {
  await page.addInitScript(() => {
    const input = Object.assign(new EventTarget(), {
      id: "usb",
      name: "Drums",
      state: "connected",
      open: async () => {},
      close: async () => {},
    });
    const access = Object.assign(new EventTarget(), {
      inputs: new Map([["usb", input]]),
    });
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => access,
    });
    window.addEventListener("unplug", () => {
      access.inputs.clear();
      access.dispatchEvent(new Event("statechange"));
    });
  });
  await page.goto("/free-play");
  await page.getByText(/Connect kit/).click();
  await page.getByText("Enable MIDI").click();
  await page.getByLabel(/Available MIDI inputs/).selectOption("usb");
  await page.getByRole("link", { name: "Free Play", exact: true }).click();
  await expect(page.getByText(/MIDI connected/)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("unplug")));
  await expect(page.getByText("Kit disconnected")).toBeVisible();
  await expect(page.getByText(/MIDI waiting/)).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByText("not requested")).toBeVisible();
  await page.getByText("Enable MIDI").click();
  await expect(page.getByText("Kit connected")).toBeVisible();
});

test("metronome and timing calibration", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Enable audio" }).click();
  await page.getByLabel("Tempo (BPM)").fill("200");
  await page.getByLabel("Beats per bar").fill("3");
  await page.getByText("Start metronome").click();
  await expect(page.locator('[aria-current="step"]')).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.getByText("Start calibration").click();
  const tap = page.getByRole("button", { name: "Tap with the click" });
  await tap.waitFor();
  await tap.evaluate(async (button) => {
    for (let i = 0; i < 12; i++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      (button as HTMLButtonElement).click();
    }
  });
  await page.getByText(/Apply suggested adjustment/).click();
  await page.getByText("Timing diagnostics").click();
  await expect(page.getByText(/Adjusted median/)).toBeVisible();
  const adjustment = page.getByLabel(/Timing adjustment/);
  await adjustment.press("Home");
  await page.reload();
  await expect(adjustment).toHaveValue("-250");
  await page.getByText("Reset calibration").click();
  await expect(adjustment).toHaveValue("0");
});

test("backup, reset and restore validated preferences", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Reduce drum motion").check();
  await page.getByText("Instrument volumes").click();
  await page.getByLabel(/^snare volume/).press("Home");
  const download = page.waitForEvent("download");
  await page.getByText("Export settings").click();
  const file = await (await download).path();
  page.on("dialog", (d) => d.accept());
  await page.getByText("Reset settings", { exact: true }).click();
  await expect(page.getByLabel("Reduce drum motion")).not.toBeChecked();
  await page.getByLabel("Import settings").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("alert")).toContainText("Could not apply");
  await page.getByLabel("Import settings").setInputFiles(file);
  await expect(page.getByLabel("Reduce drum motion")).toBeChecked();
  await expect(page.getByLabel(/^snare volume/)).toHaveValue("0");
});

test("keyboard challenge saves a result", async ({ page }) => {
  await page.goto("/play");
  await page.getByText("Big steps").click();
  await page.getByLabel("Mode", { exact: true }).selectOption("Challenge");
  await page.getByLabel(/Tempo/).fill("180");
  await page.getByText("Start Challenge").click();
  await page.waitForFunction(() =>
    document.querySelector(".count")?.textContent?.includes("Bar 1 · Beat 1"),
  );
  await page.keyboard.press("a");
  await expect(page.getByText(/You finished/)).toBeVisible();
  await expect(page.getByText(/points/)).not.toContainText("0 hits");
  await page.reload();
  await expect(page.getByRole("button", { name: /Big steps/ })).toContainText(
    "Best",
  );
});
test("edit, loop, reload and play a saved beat", async ({ page }) => {
  await page.goto("/sequencer");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Kick step 1");
  await click("Play beat");
  await page.getByText(/Playing · Bar/).waitFor();
  await click("Stop");
  await click("Save pattern");
  await page.reload();
  await click("Open My beat");
  await click("Play as a Game");
  await click("Start Practice");
  await page.getByText(/Ready ·/).waitFor();
  await click("Stop");
  await click("← Back");
  await expect(
    page.getByRole("button", { name: "Kick step 1", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("learn, assess, continue and check progress", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.getByText(/Continue Learning/).click();
  await page.getByLabel(/Tempo/).fill("120");
  await page.getByText("Find my drum").click();
  await page.getByRole("button", { name: "Kick", exact: true }).click();
  for (const mode of [
    "Watch and listen",
    "Practice",
    "Practice",
    "Challenge",
  ]) {
    await page
      .getByRole("button", { name: "Start " + mode, exact: true })
      .click();
    await page.getByText(/Ready ·/).waitFor();
    for (const beat of [1, 3]) {
      await page.waitForFunction(
        (n) =>
          document
            .querySelector(".count")
            ?.textContent?.includes("Bar 1 · Beat " + n),
        beat,
      );
      if (mode !== "Watch and listen") await page.keyboard.press("a");
    }
  }
  await expect(page.getByText("Lesson complete!")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Find the snare", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByText("Parent dashboard").click();
  await expect(page.getByText(/1 of 48/)).toBeVisible();
});

test("Play repeats the pattern after one count-in until stopped", async ({
  page,
}) => {
  await page.goto("/play");
  await page.getByText("Big steps").click();
  const repeat = page.getByLabel("Repeat until I press Stop");
  await expect(repeat).toBeChecked();
  await expect(page.getByLabel("Guide drums")).toBeChecked();
  await page.getByLabel(/Tempo/).fill("180");
  await page.getByText("Start Practice").click();
  await expect(page.locator(".count")).toContainText("Round 2", {
    timeout: 7000,
  });
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await repeat.uncheck();
  await page.getByText("Start Practice").click();
  await expect(page.getByText(/You finished!/)).toBeVisible();
});
