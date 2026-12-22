import { it, expect, vi } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import {
  blank,
  copy,
  edit,
  list,
  meter,
  paste,
  put,
  quantize,
  record,
  save,
} from "./edit";
import { parse, ppq, serialize, slice, type Chart } from "../../music/chart";
import { library } from "../../music/library";
import { App } from "../../app/App";
vi.mock("../../audio/synth", () => ({
  unlock: vi.fn(),
  audible: () => false,
  settings: { volume: 1 },
  bindAudio: () => {},
  live: { play: vi.fn() },
}));
it("keeps unquantized hits across display changes and restores a take", () => {
  const a: Chart = record(
    blank(),
    { drum: "kick", tick: 202, velocity: 63 },
    false,
  );
  const b = record(a, { drum: "snare", tick: 202, velocity: 70 }, false);
  const q = quantize(b);
  expect(q.notes.map((n) => n.tick)).toEqual([240, 240]);
  expect(quantize({ ...q, grid: 1 }, true).notes).toEqual(b.notes);
  expect(put(q.notes, q.notes[0]!, true)).toHaveLength(1);
  const h = edit({ past: [], now: a, future: [] }, b);
  expect(edit(h, "undo").now).toBe(a);
  expect(edit(edit(h, "undo"), "redo").now).toBe(b);
});
it("copies bars and retains beat positions across meter changes", () => {
  const a = copy(library[0]!);
  const b = meter(paste(a, 1, a.notes), 3);
  expect(b.notes).toHaveLength(6);
  expect(b.notes[3]?.tick).toBe(3 * ppq);
  expect(slice(b, 1, 2).notes[0]?.tick).toBe(0);
  expect(library[0]!.bars).toBe(1);
  expect(a.id).not.toBe(library[0]!.id);
  save(b);
  expect(() => save(a)).toThrow();
  expect(list()).toContainEqual(parse(serialize(b)));
  expect(() =>
    parse(JSON.stringify({ ...b, notes: [{ drum: "unknown" }] })),
  ).toThrow();
});
it("can save, reopen, send to Play and return with notes intact", () => {
  history.replaceState(null, "", "/sequencer");
  const open = () => render(<App />);
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  open();
  click("Kick step 1");
  click("Save pattern");
  cleanup();
  open();
  click("Open My beat");
  click("Play as a Game");
  expect(screen.getByText("A = Kick")).toBeTruthy();
  click("← Back");
  expect(
    screen
      .getByRole("button", { name: "Kick step 1" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  cleanup();
});
