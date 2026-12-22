import { worlds } from "./content";
import { phrase } from "../../music/library";
import {
  drums,
  levels,
  parse,
  serialize,
  whole,
  type Chart,
  type Level,
} from "../../music/chart";
import { pads, type Instrument } from "../../drums/pads";
import type { Assignments } from "../../drums/mapping";
import type { Result } from "../../music/score";
export const sequence = [
  "Explain",
  "Find",
  "Watch",
  "Guided",
  "Solo",
  "Check",
  "Celebrate",
] as const;
export type Step = (typeof sequence)[number];
export interface Lesson {
  version: 1;
  id: string;
  world: number;
  title: string;
  goal: string;
  text: string;
  minutes: number;
  prior?: string;
  chart: Chart;
  required: Instrument[];
  steps: Step[];
  pass: number;
  tip: string;
  band: "bass" | "tune" | "both" | "none";
  question?: { prompt: string; choices: string[]; answer: number };
}
export const lessons: Lesson[] = [];
worlds.forEach(([, , , rows], world) =>
  rows.forEach(([id, title, goal, text, bpm, pattern, beats]) => {
    const chart = phrase(
      "lesson-" + id,
      title,
      goal,
      "School",
      bpm,
      pattern,
      beats,
    );
    chart.level = "Beginner";
    if (["alternate", "six", "longfill"].includes(id))
      chart.notes.forEach((n, i) => (n.hand = i % 2 ? "L" : "R"));
    lessons.push({
      version: 1,
      id,
      world,
      title,
      goal,
      text,
      minutes: world === 7 ? 5 : 2,
      prior: lessons.at(-1)?.id,
      chart,
      required: drums(chart).map((p) => p.id),
      steps: [...sequence],
      pass: 60,
      tip: "Try the first beat slowly. " + text.split(".")[0] + ".",
      band:
        world !== 7
          ? "none"
          : id === "bass"
            ? "bass"
            : id === "melody"
              ? "tune"
              : "both",
      question:
        id === "four"
          ? {
              prompt: "How many beats in this bar?",
              choices: ["Three", "Four"],
              answer: 1,
            }
          : undefined,
    });
  }),
);
export function validate(all: Lesson[]) {
  const seen = new Set<string>();
  for (const l of all) {
    const c = parse(serialize(l.chart));
    if (
      l.version !== 1 ||
      !l.id ||
      seen.has(l.id) ||
      !l.goal ||
      !l.title ||
      !l.text ||
      !l.tip ||
      !worlds[l.world] ||
      !whole(l.minutes, 2, 5) ||
      !whole(l.pass, 1, 100) ||
      !c.notes.length ||
      (l.prior && !seen.has(l.prior)) ||
      l.steps.some((s) => !sequence.includes(s)) ||
      !l.steps.includes("Check") ||
      !l.required.every((d) => pads.some((p) => p.id === d)) ||
      drums(c).some((p) => !l.required.includes(p.id)) ||
      (l.question && !l.question.choices[l.question.answer])
    )
      throw Error("Invalid lesson " + l.id);
    seen.add(l.id);
  }
}
export function adapt(chart: Chart, map: Assignments) {
  const replacements = new Map<Instrument, Instrument>();
  const notes = chart.notes.map((n) => {
    if (map[n.drum].length) return n;
    const options: Instrument[] =
      n.drum === "openHat"
        ? ["closedHat", "ride", "snare"]
        : ["highTom", "midTom", "floorTom"].includes(n.drum)
          ? ["midTom", "highTom", "floorTom", "snare"]
          : ["closedHat", "ride", "crash", "snare"];
    const drum =
      options.find(
        (d) =>
          map[d].length &&
          !chart.notes.some((m) => m.tick === n.tick && m.drum === d),
      ) ?? n.drum;
    replacements.set(n.drum, drum);
    return { ...n, drum };
  });
  return { chart: { ...chart, notes }, replacements };
}
export type Attempt = {
  id: string;
  at: number;
  bpm: number;
  level: Level;
  accuracy: number;
  stars: number;
  early: number;
  late: number;
  parts: Result["parts"];
};
export interface Progress {
  version: 1;
  last?: string;
  attempts: Attempt[];
  started: string[];
  seconds: number;
  sessions?: { id: string; at: number; seconds: number }[];
}
export const fresh = (): Progress => ({
  version: 1,
  started: [],
  attempts: [],
  seconds: 0,
});
export const key = "bq-school-v1";
export function read(raw: string) {
  const p: Progress = JSON.parse(raw);
  const exists = (id: string) => lessons.some((l) => l.id === id);
  if (
    p?.version !== 1 ||
    !whole(p.seconds, 0, 1e9) ||
    (p.sessions !== undefined &&
      (!Array.isArray(p.sessions) ||
        p.sessions.length > 30 ||
        p.sessions.some(
          (s) =>
            !s ||
            !exists(s.id) ||
            !whole(s.at, 0, 8e15) ||
            !whole(s.seconds, 1, 1e9),
        ))) ||
    (p.last !== undefined && !exists(p.last)) ||
    !Array.isArray(p.started) ||
    !p.started.every(exists) ||
    !Array.isArray(p.attempts) ||
    p.attempts.length > 50000 ||
    p.attempts.some(
      (a) =>
        !a ||
        !exists(a.id) ||
        !levels.includes(a.level) ||
        !whole(a.at, 0, 8e15) ||
        !whole(a.bpm, 40, 200) ||
        !whole(a.stars, 0, 3) ||
        !whole(a.accuracy, 0, 100) ||
        !whole(a.early, 0, 6000) ||
        !whole(a.late, 0, 6000) ||
        !Array.isArray(a.parts) ||
        a.parts.length > 12 ||
        a.parts.some(
          (t) =>
            !t ||
            !pads.some((p) => p.id === t.drum) ||
            !whole(t.accuracy, 0, 100),
        ),
    )
  )
    throw Error("Invalid progress");
  return p;
}
export function load() {
  try {
    return read(localStorage.getItem(key) ?? "");
  } catch {
    return fresh();
  }
}
export function persist(p: Progress) {
  localStorage.setItem(key, JSON.stringify(p));
}
export function reset() {
  localStorage.removeItem(key);
  return fresh();
}
export const historyFor = (p: Progress, l: Lesson) =>
  p.attempts.filter((a) => a.id === l.id);
export const complete = (p: Progress, l: Lesson) =>
  historyFor(p, l).some((a) => a.accuracy >= l.pass);
export function next(p: Progress) {
  const last = lessons.find((l) => l.id === p.last);
  if (last && !complete(p, last)) return last;
  return lessons.find((l) => !complete(p, l)) ?? lessons.at(-1)!;
}
export function advice(p: Progress, l: Lesson) {
  const recent = historyFor(p, l).slice(-3);
  const bpm = recent.at(-1)?.bpm ?? l.chart.bpm;
  const tips: string[] = [];
  if (recent.length < 3) return { bpm, tips };
  const often = (f: (a: Attempt) => boolean) => recent.filter(f).length >= 2;
  if (often((a) => a.early >= 2 && a.early > a.late * 2))
    tips.push("Wait for the click.");
  if (often((a) => a.late >= 2 && a.late > a.early * 2))
    tips.push("Get ready just before the click.");
  const part = pads.find((d) =>
    often((a) => a.parts.some((t) => t.drum === d.id && t.accuracy < 60)),
  );
  if (part) tips.push("Try " + part.name + " alone.");
  const slow = often((a) => a.accuracy < l.pass);
  if (slow)
    tips.push(
      "Repeat this lesson." +
        (l.prior
          ? " Revisit " + lessons.find((x) => x.id === l.prior)!.title + "."
          : ""),
    );
  const faster = recent.every(
    (a) => a.accuracy >= 85 && a.bpm === bpm && a.level === recent[0]!.level,
  );
  return {
    bpm: Math.max(40, Math.min(200, bpm + (slow ? -5 : faster ? 5 : 0))),
    tips,
  };
}
export function session(p: Progress, minutes: number) {
  const done = lessons.filter((l) => complete(p, l)),
    i = p.attempts.length;
  const review = done.sort(
    (a, b) =>
      (historyFor(p, a).at(-1)?.accuracy ?? 0) -
      (historyFor(p, b).at(-1)?.accuracy ?? 0),
  );
  return [
    lessons[6 + (i % 3)]!,
    review[i % Math.min(3, done.length)] ?? lessons[0]!,
    next(p),
    lessons[5 + (i % 2) * 6]!,
  ].map((lesson, j) => ({
    lesson,
    seconds: minutes * [9, 15, 24, 12][j]!,
    name: ["Warm up", "Review", "Today", "Fun finish"][j]!,
  }));
}
