import type { AudioEngine } from "./engine";
import { sounds } from "../drums/sounds";
import type { Sound } from "../music/transport";
let engine: AudioEngine | undefined;
let delay = () => 0;
export function bindAudio(audio: AudioEngine, offset: () => number) {
  engine = audio;
  delay = offset;
  return () => {
    if (engine === audio) {
      engine = undefined;
      delay = () => 0;
    }
  };
}
export const settings = {
  get offset() {
    return delay();
  },
};
export const clock = () => engine?.currentTime ?? 0;
export const audible = () => engine?.snapshot().state === "running";
export function unlock() {
  const audio = engine!;
  const ready = audible();
  const started = ready ? Promise.resolve() : audio.activate();
  return {
    state: ready ? "running" : "starting",
    resume: async () => {
      await started;
      if (audio.snapshot().state !== "running")
        throw Error("Audio unavailable");
    },
  };
}
export function voice() {
  const group = Symbol();
  const pending = new Map<() => void, number>();
  function track(cancel: () => void, end: number) {
    for (const [task, until] of pending)
      if (until < clock()) pending.delete(task);
    pending.set(cancel, end);
  }
  return {
    play(s: Sound, time = clock()) {
      if (!engine) return;
      if (typeof s === "string")
        track(engine.scheduleClick(time, s === "down", 0.6), time + 0.06);
      else
        engine.schedule(
          {
            instrument: sounds[s.drum],
            timestamp: performance.now(),
            velocity: Math.min(127, s.velocity * (s.accent ? 1.35 : 1)),
          },
          time,
          group,
        );
    },
    band(kind: string, beat: number, time: number) {
      const audio = engine;
      if (!audio || beat < 0) return;
      const tone = (hz: number, level: number) =>
        track(audio.scheduleTone(hz, level, time), time + 0.5);
      const root = [110, 131, 147, 98][Math.floor(beat / 4) % 4]!;
      if (kind !== "tune" && beat % 2 === 0) tone(root, 0.35);
      if (kind !== "bass")
        tone(root * [4, 5, 6, 5, 4, 6, 8, 6][beat % 8]!, 0.13);
    },
    cancel() {
      engine?.cancelGroup(group);
      for (const task of pending.keys()) task();
      pending.clear();
    },
  };
}
export const live = voice();
