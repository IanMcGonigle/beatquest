import { type Chart, type Level, ppq } from "./chart";
import type { Instrument } from "../drums/pads";
export const windows: Record<Level, number[]> = {
  Beginner: [60, 110, 180],
  Intermediate: [40, 80, 130],
  Advanced: [25, 55, 90],
};
export class Judge {
  readonly targets;
  streak = 0;
  best = 0;
  extras: Instrument[] = [];
  constructor(
    chart: Chart,
    readonly limits = windows[chart.level],
  ) {
    this.targets = chart.notes.map((n) => ({
      drum: n.drum,
      ms: (n.tick * 60000) / chart.bpm / ppq,
      error: null as number | null,
      points: 0,
      miss: false,
    }));
  }
  expire(ms: number) {
    for (const t of this.targets)
      if (!t.miss && t.error === null && ms > t.ms + this.limits[2]!) {
        t.miss = true;
        this.streak = 0;
      }
  }
  hit(drum: Instrument, ms: number) {
    this.expire(ms);
    const t = this.targets
      .filter(
        (t) =>
          t.drum === drum &&
          !t.miss &&
          t.error === null &&
          Math.abs(t.ms - ms) <= this.limits[2]!,
      )
      .sort(
        (a, b) => Math.abs(a.ms - ms) - Math.abs(b.ms - ms) || a.ms - b.ms,
      )[0];
    if (!t) {
      this.extras.push(drum);
      this.streak = 0;
      return "Listen for the next beat";
    }
    t.error = ms - t.ms;
    const grade = this.limits.findIndex((l) => Math.abs(t.error!) <= l);
    t.points = [100, 80, 60][grade]!;
    this.best = Math.max(this.best, ++this.streak);
    return (
      ["Perfect!", "Great!", "Good!"][grade] +
      (grade ? (t.error < 0 ? " A little early" : " A little late") : "")
    );
  }
  summary() {
    const hits = this.targets.filter((t) => t.points);
    const accuracy = (d?: Instrument) =>
      Math.round(
        (100 * hits.filter((t) => !d || d === t.drum).length) /
          Math.max(
            1,
            this.targets.filter((t) => !d || d === t.drum).length +
              this.extras.filter((x) => !d || x === d).length,
          ),
      );
    const percent = accuracy();
    return {
      accuracy: percent,
      score: hits.reduce((a, t) => a + t.points, 0),
      hits: hits.length,
      missed: this.targets.length - hits.length,
      extra: this.extras.length,
      streak: this.streak,
      best: this.best,
      early: hits.filter((t) => t.error! < 0).length,
      late: hits.filter((t) => t.error! > 0).length,
      stars: [50, 75, 90].filter((n) => percent >= n).length,
      parts: [...new Set([...this.targets.map((t) => t.drum), ...this.extras])]
        .map((d) => ({ drum: d, accuracy: accuracy(d) }))
        .sort((a, b) => a.accuracy - b.accuracy),
    };
  }
}
export type Result = ReturnType<Judge["summary"]>;
