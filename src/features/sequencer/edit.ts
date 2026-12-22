import {
  lengthOf,
  ppq,
  parse,
  serialize,
  type Chart,
  type Note,
} from "../../music/chart";
import { library } from "../../music/library";
export function copy(c: Chart): Chart {
  return { ...structuredClone(c), id: crypto.randomUUID() };
}
export function blank() {
  return {
    ...copy(library[0]!),
    title: "My beat",
    description: "",
    type: "Custom",
    grid: 2,
    notes: [],
  };
}
export const step = (c: Chart) => ppq / c.grid;
export function put(notes: Note[], n: Note, toggle = false) {
  const rest = notes.filter((a) => a.tick !== n.tick || a.drum !== n.drum);
  return toggle && rest.length < notes.length ? rest : [...rest, n];
}
export function record(c: Chart, n: Note, snap: boolean) {
  const raw = Math.round(n.tick);
  if (raw < 0 || raw >= lengthOf(c)) return c;
  const tick = snap
    ? Math.min(lengthOf(c) - step(c), Math.round(raw / step(c)) * step(c))
    : raw;
  return { ...c, notes: put(c.notes, { ...n, raw, tick }) };
}
export function quantize(c: Chart, restore = false) {
  return c.notes.reduce<Chart>(
    (next, n) => record(next, { ...n, tick: n.raw ?? n.tick }, !restore),
    { ...c, notes: [] },
  );
}
export function meter(c: Chart, beats: number) {
  const scale = (tick: number) =>
    Math.floor(tick / c.beats / ppq) * beats * ppq + (tick % (c.beats * ppq));
  return {
    ...c,
    beats,
    notes: c.notes
      .filter((n) => n.tick % (c.beats * ppq) < beats * ppq)
      .map((n) => ({ ...n, tick: scale(n.tick), raw: undefined })),
  };
}
export function paste(c: Chart, bar: number, notes: Note[]) {
  const size = c.beats * ppq;
  return {
    ...c,
    bars: Math.max(c.bars, bar + 1),
    notes: [
      ...c.notes.filter((n) => Math.floor(n.tick / size) !== bar),
      ...notes
        .filter((n) => n.tick < size)
        .map((n) => ({ ...n, tick: n.tick + bar * size, raw: undefined })),
    ],
  };
}
export interface History {
  past: Chart[];
  now: Chart;
  future: Chart[];
}
export function edit(h: History, action: Chart | "undo" | "redo"): History {
  const { past, now, future } = h;
  if (action === "undo")
    return past.length
      ? { past: past.slice(0, -1), now: past.at(-1)!, future: [now, ...future] }
      : h;
  if (action === "redo" && !future.length) return h;
  return {
    past: [...past.slice(-49), now],
    now: action === "redo" ? future[0]! : action,
    future: action === "redo" ? future.slice(1) : [],
  };
}
const prefix = "bq-pattern:";
export function save(c: Chart, overwrite = false) {
  const key = prefix + c.id;
  if (!overwrite && localStorage.getItem(key) !== null)
    throw Error("Already saved");
  localStorage.setItem(key, serialize(c));
}
export function remove(c: Chart) {
  localStorage.removeItem(prefix + c.id);
}
export function list() {
  const charts: Chart[] = [];
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(prefix)) {
        try {
          const c = parse(localStorage.getItem(key)!);
          if (key === prefix + c.id) charts.push(c);
        } catch {
          /* Leave unknown versions intact. */
        }
      }
  } catch {
    /* storage disabled */
  }
  return charts;
}
