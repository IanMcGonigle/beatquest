import { pads, type Instrument } from "../drums/pads";
export const ppq = 480;
export const levels = ["Beginner", "Intermediate", "Advanced"] as const;
export type Level = (typeof levels)[number];
export interface Note {
  tick: number;
  drum: Instrument;
  velocity: number;
  accent?: boolean;
  hand?: "L" | "R";
  limb?: "hand" | "foot";
  raw?: number;
}
export interface Chart {
  version: 1;
  id: string;
  title: string;
  description: string;
  type: string;
  level: Level;
  bpm: number;
  beats: number;
  bars: number;
  grid: number;
  count: number;
  notes: Note[];
  sections?: { bar: number; name: string }[];
  loop?: [number, number];
}
export const lengthOf = (c: Chart) => c.bars * c.beats * ppq;
export const drums = (c: Chart) =>
  pads.filter((p) => c.notes.some((n) => n.drum === p.id));
export const whole = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;
export function parse(raw: string): Chart {
  const c = JSON.parse(raw);
  if (c?.version === 0) {
    c.version = 1;
    c.count = 1;
    c.grid ??= 2;
  }
  const chart: Chart = c;
  if (
    chart?.version !== 1 ||
    ![chart.id, chart.title, chart.description, chart.type].every(
      (s) => typeof s === "string" && s.length <= 500,
    ) ||
    !chart.id.trim() ||
    !chart.title.trim() ||
    !levels.includes(chart.level) ||
    !whole(chart.bpm, 40, 200) ||
    !whole(chart.bars, 1, 16) ||
    !whole(chart.beats, 2, 7) ||
    !whole(chart.count, 0, 4) ||
    ![1, 2, 3, 4].includes(chart.grid) ||
    !Array.isArray(chart.notes) ||
    chart.notes.length > 6000 ||
    chart.notes.some(
      (n) =>
        !n ||
        !whole(n.tick, 0, lengthOf(chart) - 1) ||
        !pads.some((p) => p.id === n.drum) ||
        !whole(n.velocity, 1, 127) ||
        ![undefined, true, false].includes(n.accent) ||
        ![undefined, "L", "R"].includes(n.hand) ||
        ![undefined, "hand", "foot"].includes(n.limb) ||
        (n.raw !== undefined && !whole(n.raw, 0, lengthOf(chart) - 1)),
    ) ||
    new Set(chart.notes.map((n) => n.tick + ":" + n.drum)).size !==
      chart.notes.length ||
    (chart.sections !== undefined &&
      (!Array.isArray(chart.sections) ||
        chart.sections.some(
          (s, i) =>
            !s ||
            (i > 0 && s.bar <= chart.sections![i - 1]!.bar) ||
            !whole(s.bar, 0, chart.bars - 1) ||
            typeof s.name !== "string",
        ))) ||
    (chart.loop !== undefined &&
      (!Array.isArray(chart.loop) ||
        chart.loop.length !== 2 ||
        !whole(chart.loop[0], 0, chart.bars - 1) ||
        !whole(chart.loop[1], chart.loop[0] + 1, chart.bars)))
  )
    throw Error("Check the pattern format and version.");
  return chart;
}
export const serialize = (c: Chart) => JSON.stringify(parse(JSON.stringify(c)));
export function slice(c: Chart, start: number, end: number): Chart {
  const a = start * c.beats * ppq,
    b = end * c.beats * ppq;
  return {
    ...c,
    bars: end - start,
    loop: undefined,
    sections: undefined,
    notes: c.notes
      .filter((n) => n.tick >= a && n.tick < b)
      .map((n) => ({ ...n, tick: n.tick - a, raw: undefined })),
  };
}
