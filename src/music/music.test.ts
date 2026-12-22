import { expect, it } from "vitest";
import { library, phrase } from "./library";
import { parse, serialize, slice, ppq } from "./chart";
import { Judge } from "./score";
import { Transport } from "./transport";
import { best, saveBest } from "../features/gameplay/Play";
const song = phrase("test", "Test", "", "Test", 120, "ks k - - - - - -");
it("round trips the collection and shifts sections", () => {
  for (const c of library) expect(parse(serialize(c))).toEqual(c);
  expect(slice(library[13]!, 1, 2).notes[0]?.tick).toBe(0);
  expect(() => parse('{"version":3}')).toThrow();
});
it("chooses closest once, scores simultaneous notes and counts extras", () => {
  const j = new Judge({ ...song, level: "Beginner" });
  j.hit("kick", 150);
  expect(j.targets[2]?.error).toBe(-100);
  j.hit("snare", 3);
  j.hit("kick", 10);
  j.hit("kick", 20);
  expect(j.summary()).toMatchObject({
    hits: 3,
    score: 280,
    accuracy: 75,
    extra: 1,
    best: 3,
    stars: 2,
  });
  const r = j.summary();
  saveBest(song, r);
  saveBest(song, new Judge({ ...song, level: "Beginner" }).summary());
  expect(best(song)).toEqual(r);
});
it("breaks ties earlier and expires misses", () => {
  const j = new Judge({ ...song, level: "Beginner" });
  j.hit("kick", 125);
  j.expire(500);
  expect(j.targets[0]?.points).toBe(60);
  expect(j.summary().missed).toBe(2);
  expect(j.streak).toBe(0);
});
it("uses audio time, offsets, pause, seek, restart and loop without repeating count", () => {
  let now = 0;
  const times: number[] = [];
  const t = new Transport(
    song,
    () => now,
    (_, time) => times.push(time),
    () => {},
    true,
    true,
    false,
  );
  t.restart();
  expect(times).toEqual([0]);
  now = 2;
  t.pump();
  t.pump();
  expect(times).toEqual([0, 2, 2]);
  now = 2.5;
  expect(t.position).toBe(ppq);
  expect(t.input(975, 1000, 25)).toBeCloseTo(432);
  t.pause();
  now = 4;
  expect(t.position).toBe(ppq);
  t.resume();
  now = 5.5;
  t.pump();
  expect(t.position).toBe(0);
  expect(times.slice(-2)).toEqual([5.5, 5.5]);
  t.restart();
  expect(t.position).toBe(-4 * ppq);
  t.stop();
  expect(t.running).toBe(false);
});
it("migrates early charts and rejects duplicate hits", () => {
  const legacy = { ...song, version: 0, grid: undefined, count: undefined };
  expect(parse(JSON.stringify(legacy))).toEqual(song);
  expect(() =>
    serialize({ ...song, notes: [...song.notes, ...song.notes] }),
  ).toThrow();
});
