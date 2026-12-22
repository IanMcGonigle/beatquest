import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Play } from "./Play";
import type { Kit } from "../../app/kit";
let now = 0;
const play = vi.fn();
vi.mock("../../audio/synth", () => ({
  settings: { offset: 0 },
  live: { play: vi.fn() },
  unlock: () => ({ state: "running" }),
  clock: () => now,
  audible: () => true,
  voice: () => ({ play, cancel: vi.fn() }),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("repeats audible practice without a second count-in and allows a single pass", () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D,
  );
  const kit = { subscribe: () => () => {} } as unknown as Kit;
  render(<Play kit={kit} />);
  const click = (name: string) => fireEvent.click(screen.getByText(name));
  click("Big steps");
  expect(
    (screen.getByLabelText("Repeat until I press Stop") as HTMLInputElement)
      .checked,
  ).toBe(true);
  click("Start Practice");
  const advance = (beats: number) =>
    act(() => {
      now = (beats * 60) / 65;
      vi.advanceTimersByTime(32);
    });
  advance(4);
  advance(8);
  expect(screen.getByText(/Round 2 · Bar 1 · Beat 1/)).toBeTruthy();
  expect(play.mock.calls.filter(([s]) => s.drum === "kick")).toHaveLength(2);
  click("Stop");
  click("Repeat until I press Stop");
  click("Start Practice");
  advance(17);
  expect(screen.getByText(/You finished!/)).toBeTruthy();
});
