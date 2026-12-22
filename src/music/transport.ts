import { ppq, lengthOf, type Chart, type Note } from "./chart";
export type Sound = Note | "click" | "down";
export class Transport {
  private origin = 0;
  private frozen = 0;
  private index = 0;
  private cycle = 0;
  private events: { tick: number; sound: Sound }[] = [];
  running = false;
  readonly step: number;
  readonly size: number;
  constructor(
    readonly chart: Chart,
    private clock: () => number,
    private emit: (s: Sound, time: number, tick: number) => void,
    private cancel: () => void,
    readonly loop = false,
    guide = true,
    click = true,
  ) {
    this.step = 60 / chart.bpm / ppq;
    this.size = lengthOf(chart);
    if (guide)
      this.events = chart.notes.map((n) => ({ tick: n.tick, sound: n }));
    for (
      let tick = -chart.count * chart.beats * ppq;
      tick < (click ? this.size : 0);
      tick += ppq
    )
      this.events.push({
        tick,
        sound: tick % (chart.beats * ppq) ? "click" : "down",
      });
    this.events.sort((a, b) => a.tick - b.tick);
  }
  get elapsed() {
    return this.running
      ? (this.clock() - this.origin) / this.step
      : this.frozen;
  }
  get position() {
    return this.loop && this.elapsed >= 0
      ? this.elapsed % this.size
      : this.elapsed;
  }
  get beat() {
    return (Math.floor(this.position / ppq) % this.chart.beats) + 1;
  }
  get bar() {
    return Math.floor(this.position / ppq / this.chart.beats) + 1;
  }
  input(timestamp: number, now: number, offset: number) {
    return this.elapsed + (timestamp - now - offset) / 1000 / this.step;
  }
  pause() {
    this.frozen = this.elapsed;
    this.running = false;
    this.cancel();
  }
  stop() {
    this.pause();
    this.frozen = 0;
  }
  restart() {
    this.seek(-this.chart.count * this.chart.beats * ppq);
  }
  resume() {
    this.seek(this.frozen);
  }
  seek(tick: number) {
    this.cancel();
    this.origin = this.clock() - tick * this.step;
    this.running = true;
    this.cycle = Math.max(0, Math.floor(tick / this.size));
    this.index = this.events.findIndex(
      (e) =>
        e.tick + this.cycle * this.size >= tick &&
        (this.cycle === 0 || e.tick >= 0),
    );
    if (this.index < 0) this.index = this.events.length;
    this.pump();
  }
  pump() {
    if (!this.running) return;
    const now = this.clock();
    while (true) {
      const e = this.events[this.index];
      if (!e) {
        if (!this.loop || !this.events.some((e) => e.tick >= 0)) return;
        this.cycle++;
        this.index = this.events.findIndex((e) => e.tick >= 0);
        continue;
      }
      const when = this.origin + (this.cycle * this.size + e.tick) * this.step;
      if (when > now + 0.12) return;
      if (when >= now - 0.04) this.emit(e.sound, Math.max(now, when), e.tick);
      this.index++;
    }
  }
}
