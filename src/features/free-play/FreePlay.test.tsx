import {
  cleanup,
  render,
  screen,
  fireEvent,
  act,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { App } from "../../app/App";
import { AudioEngine } from "../../audio/engine";
import { MockAccess, MockInput } from "../../midi/mock";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "requestMIDIAccess");
});
function openPlay() {
  history.replaceState(null, "", "/free-play");
  render(<App />);
}
it("plays overlapping keyboard and pointer hits once and times from the first hit", () => {
  vi.useFakeTimers();
  const play = vi.spyOn(AudioEngine.prototype, "play");
  openPlay();
  vi.advanceTimersByTime(3000);
  fireEvent.keyDown(window, { key: "f" });
  fireEvent.keyDown(window, { key: "f", repeat: true });
  fireEvent.keyDown(screen.getByRole("slider"), { key: "f" });
  fireEvent(
    screen.getByText("Kick"),
    new MouseEvent("pointerdown", { button: 0, bubbles: true }),
  );
  expect(play).toHaveBeenCalledTimes(2);
  expect(document.querySelectorAll(".pad.lit")).toHaveLength(2);
  vi.advanceTimersByTime(1000);
  expect(screen.getByText("00:01")).toBeTruthy();
  expect(document.querySelector(".lit")).toBeNull();
});
it("changes the kit and master controls", async () => {
  const volume = vi.spyOn(AudioEngine.prototype, "setMasterVolume");
  const mute = vi.spyOn(AudioEngine.prototype, "setMuted");
  openPlay();
  const select = screen.getByRole<HTMLSelectElement>("combobox");
  await act(async () => {
    fireEvent.change(select, { target: { value: "space" } });
  });
  expect(select.value).toBe("space");
  fireEvent.change(screen.getByRole("slider"), { target: { value: "22" } });
  fireEvent.click(screen.getByText("Mute"));
  expect(volume).toHaveBeenLastCalledWith(0.22);
  expect(mute).toHaveBeenLastCalledWith(true);
});
it("keeps velocity feedback independent across MIDI hits and reports disconnects", async () => {
  const access = new MockAccess(),
    input = new MockInput("usb", "Kit");
  access.connect(input);
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: access.request,
  });
  openPlay();
  fireEvent.click(screen.getByText(/Connect kit/));
  fireEvent.click(screen.getByText("Enable MIDI"));
  fireEvent.change(await screen.findByLabelText(/Available MIDI inputs/), {
    target: { value: "usb" },
  });
  await screen.findByText("Kit connected");
  fireEvent.click(screen.getByText("Free Play"));
  act(() => {
    input.send([153, 38, 32]);
    input.send([153, 36, 127]);
  });
  const strength = (name: string) =>
    Number(
      screen
        .getByText(name)
        .closest("button")
        ?.style.getPropertyValue("--strength"),
    );
  expect(strength("Snare")).toBeCloseTo(32 / 127);
  expect(strength("Kick")).toBe(1);
  act(() => access.disconnect(input));
  expect(screen.getByText("Kit disconnected")).toBeTruthy();
});
