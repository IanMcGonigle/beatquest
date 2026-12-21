import { beforeEach, expect, it } from "vitest";
import { backup, read, initial, restore, reset } from "./config";
import { saveKit, loadKit } from "./kits";
import { defaults } from "../drums/mapping";
beforeEach(() => localStorage.clear());
it("migrates preferences and legacy keyboard maps once", () => {
  localStorage.setItem(
    "beat-quest-preferences",
    JSON.stringify({ version: 0, state: { labels: false, masterVolume: 0.4 } }),
  );
  localStorage.setItem(
    "beat-quest-keys",
    JSON.stringify({ ...initial.keys, kick: "B" }),
  );
  expect(read(localStorage)).toMatchObject({
    labels: false,
    masterVolume: 0.4,
    keys: { kick: "B" },
  });
  expect(read(localStorage).keys.kick).toBe("B");
  expect(localStorage.getItem("beat-quest-keys")).toBeNull();
});
it("round trips maps and leaves unrelated storage intact", () => {
  const map = defaults();
  map.notes.snare = [68];
  saveKit("usb", map);
  localStorage.setItem("other", "keep");
  const json = backup({ ...initial, midiId: "usb", adjustmentMs: 17 });
  reset();
  expect(loadKit("usb")).toEqual(defaults());
  restore(json);
  expect(read(localStorage)).toMatchObject({ midiId: "usb", adjustmentMs: 17 });
  expect(loadKit("usb")).toEqual(map);
  expect(localStorage.getItem("other")).toBe("keep");
});
it("rejects corrupt imports before writing any records", () => {
  saveKit(null, defaults());
  const json = backup(initial);
  const data = JSON.parse(json);
  for (const state of [
    { masterVolume: -1 },
    { adjustmentMs: 251 },
    { keys: { ...initial.keys, kick: "F" } },
    { velocityCurve: "unknown" },
    { volumes: {} },
    { muted: 1 },
    { selectedSoundKit: "missing" },
  ]) {
    expect(() =>
      restore(JSON.stringify({ ...data, state: { ...initial, ...state } })),
    ).toThrow();
  }
  data.profiles[0].config.notes.kick = [38];
  expect(() => restore(JSON.stringify(data))).toThrow();
  expect(backup(initial)).toBe(json);
});
