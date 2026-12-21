import { it, expect, vi, afterEach } from "vitest";
import { syncClock, meter, scheduleBeats, type Beat } from "./clock";
import { capture, summarize } from "./calibration";

afterEach(() => {
  vi.useRealTimers();
});
it("anchors at the midpoint, preserves the event clock and applies signed adjustments", () => {
  const now = vi.fn().mockReturnValueOnce(999).mockReturnValueOnce(1001);
  const clock = syncClock({ currentTime: 4 }, now);
  const hit = { timestamp: 1530 };
  expect(clock.toAudio(hit.timestamp)).toBeCloseTo(4.53);
  expect(clock.toApp(4.53)).toBeCloseTo(hit.timestamp);
  expect(clock.difference(hit.timestamp, 4.5)).toBe(30);
  expect(clock.difference(hit.timestamp, 4.5, -30)).toBe(0);
  expect(hit.timestamp).toBe(1530);
});
it("converts fractional beats, bars and elapsed seconds", () => {
  const grid = meter(120, 3);
  expect(grid.seconds(grid.position(2, 1))).toBe(3.5);
  expect(grid.bars(grid.beats(2.25))).toBe(1.5);
  expect(() => meter(0, 4)).toThrow();
});
it("queues absolute times ahead, skips overdue beats and cancels on stop", () => {
  vi.useFakeTimers();
  const audio = { currentTime: 1 };
  const beats: Beat[] = [];
  const cancel = vi.fn();
  const track = scheduleBeats(audio, 120, 3, (event) => {
    beats.push(event);
    return cancel;
  });
  expect(beats[0]).toEqual({ index: 0, beat: 0, time: 1.1 });
  audio.currentTime = 1.4;
  vi.advanceTimersByTime(50);
  expect(beats[1]).toEqual({ index: 1, beat: 1, time: 1.6 });
  audio.currentTime = 2.4;
  vi.advanceTimersByTime(25);
  expect(beats[2]).toEqual({ index: 3, beat: 0, time: 2.6 });
  track.stop();
  expect(cancel).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
it("uses median and median absolute deviation with outliers and even counts", () => {
  expect(summarize([])).toBeNull();
  expect(summarize([-8, 10, 14, 180])).toEqual({
    offset: 12,
    variability: 11,
    suggestion: -12,
    count: 4,
  });
  expect(summarize([-40, -45, 130])?.suggestion).toBe(40);
});
it("captures only one hit per scheduled click within half a beat", () => {
  const run = capture(300);
  run.schedule(500);
  run.schedule(800);
  expect(run.hit(300)).toBe(0);
  expect(run.hit(480)).toBe(1);
  expect(run.hit(510)).toBe(1);
  expect(run.hit(820)).toBe(2);
  expect(run.result()?.offset).toBe(0);
});
