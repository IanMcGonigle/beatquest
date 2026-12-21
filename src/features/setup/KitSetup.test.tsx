import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../app/App";
import { MockAccess, MockInput } from "../../midi/mock";
import { loadKit } from "../../persistence/kits";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  Reflect.deleteProperty(navigator, "requestMIDIAccess");
});
const click = (text: string) => fireEvent.click(screen.getByText(text));
it("waits for a kit, handles crosstalk, retries, duplicates and skips, then maps live hits", async () => {
  const access = new MockAccess(),
    input = new MockInput("kit");
  access.connect(input);
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: access.request,
  });
  history.replaceState(null, "", "/settings");
  render(<App />);
  expect(screen.getByText("Set up my kit").hasAttribute("disabled")).toBe(true);
  click("Enable MIDI");
  fireEvent.change(
    await screen.findByRole("combobox", { name: /Available MIDI inputs/ }),
    {
      target: { value: "kit" },
    },
  );
  await screen.findByText("Kit connected");
  vi.useFakeTimers();
  click("Set up my kit");
  const strike = (...notes: number[]) =>
    act(() => {
      for (const note of notes) input.send([0x99, note, 100]);
      vi.advanceTimersByTime(200);
    });
  act(() => {
    input.send([0xb9, 4, 80]);
    input.send([0x99, 40, 0]);
    vi.advanceTimersByTime(200);
  });
  expect(screen.queryByText("Yes, next!")).toBeNull();
  strike(70, 71);
  expect(screen.getByText(/a few notes/)).toBeTruthy();
  click("Try again");
  strike(70, 70);
  click("Yes, next!");
  strike(70);
  expect(screen.getByText(/already belongs/)).toBeTruthy();
  click("Back");
  strike(71);
  click("Yes, next!");
  strike(72);
  click("Yes, next!");
  for (let i = 0; i < 10; i++) click("Skip");
  expect(loadKit("kit").notes.snare).toEqual([38, 40]);
  click("Kick · 72");
  strike(73);
  click("Yes, update!");
  click("Save my kit");
  expect(screen.getByText(/Kit saved/)).toBeTruthy();
  expect(loadKit("kit").notes).toMatchObject({
    snare: [71],
    kick: [73],
    rim: [],
  });
  click("Free Play");
  const snare = screen.getByRole("button", { name: "Snare" });
  act(() => input.send([0x99, 71, 100]));
  expect(snare.classList.contains("lit")).toBe(true);
  act(() => vi.advanceTimersByTime(200));
  expect(snare.classList.contains("lit")).toBe(false);
});
it("blocks conflicts and saves multiple edited notes", () => {
  history.replaceState(null, "", "/settings");
  render(<App />);
  click("Edit notes");
  const kick = screen.getByLabelText("Kick");
  fireEvent.change(kick, { target: { value: "38" } });
  click("Save notes");
  expect(screen.getByRole("alert").textContent).toContain("Snare");
  fireEvent.change(kick, { target: { value: "70, 71" } });
  click("Save notes");
  expect(loadKit(null).notes.kick).toEqual([70, 71]);
});
