import { afterEach, expect, it } from "vitest";
import { createMapper, defaults } from "./mapping";
import { parseMidi } from "../midi/messages";
import { loadKit, saveKit } from "../persistence/kits";
import { pads } from "./pads";
function message(note: number, status = 0x99, value = 72) {
  return parseMidi(
    { data: new Uint8Array([status, note, value]), timeStamp: 12.75 },
    "kit",
  )!;
}
afterEach(() => localStorage.clear());
it("maps GM aliases, distinct articulations and releases without changing the input", () => {
  const map = createMapper(defaults());
  expect(pads).toHaveLength(12);
  for (const [note, instrument] of [
    [35, "kick"],
    [36, "kick"],
    [38, "snare"],
    [40, "snare"],
    [37, "rim"],
    [42, "closedHat"],
    [44, "pedal"],
    [46, "openHat"],
    [53, "bell"],
    [59, "ride"],
    [50, "highTom"],
    [47, "midTom"],
    [41, "floorTom"],
    [57, "crash"],
  ] as const) {
    const event = message(note);
    expect(map(event)).toEqual({ ...event, instrument });
  }
  expect(map(message(38, 0x89, 21))).toMatchObject({
    instrument: "snare",
    type: "note-off",
    velocity: 21,
    channel: 10,
    timestamp: 12.75,
  });
  expect(map(message(38, 0x99, 0))).toMatchObject({ type: "note-off" });
  expect(map(message(100))).toBeNull();
  const cc = message(4, 0xb9, 96);
  expect(map(cc)).toBe(cc);
});
it("rejects ambiguous or invalid maps before saving", () => {
  for (const notes of [[38], [36, 36], [-1], [1.1], [128]]) {
    const config = defaults();
    config.notes.kick = notes;
    expect(() => saveKit("kit", config)).toThrow();
    expect(localStorage.length).toBe(0);
  }
});
it("loads isolated device profiles with a user default and safe format fallback", () => {
  const config = defaults();
  config.notes.kick = [0, 127];
  saveKit(null, config);
  expect(loadKit("new")).toEqual(config);
  saveKit("a", config);
  saveKit("b", defaults());
  const map = createMapper(loadKit("a"));
  expect(map(message(0))).toMatchObject({ instrument: "kick" });
  expect(map(message(127))).toMatchObject({ instrument: "kick" });
  expect(map(message(36))).toBeNull();
  expect(loadKit("b")).toEqual(defaults());
  for (const raw of [
    "{",
    '{"version":1,"notes":{}}',
    JSON.stringify({ ...config, version: 2 }),
  ]) {
    localStorage.setItem('beat-quest-kit:"a"', raw);
    expect(loadKit("a")).toEqual(defaults());
  }
});
it("keeps a sparse Phase 1 USB profile unchanged", () => {
  const key = 'beat-quest-kit:"usb-A"';
  const raw =
    '{"version":1,"notes":{"crash":[],"closedHat":[42],"ride":[],"highTom":[],"midTom":[],"floorTom":[],"snare":[38,40],"kick":[70,71],"rim":[],"openHat":[],"pedal":[],"bell":[]}}';
  localStorage.setItem(key, raw);
  const map = createMapper(loadKit("usb-A"));
  expect(map(message(71))).toMatchObject({ instrument: "kick" });
  expect(map(message(46))).toBeNull();
  expect(localStorage.getItem(key)).toBe(raw);
});
