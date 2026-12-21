function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return (sorted[middle]! + sorted[Math.floor((sorted.length - 1) / 2)]!) / 2;
}
export function summarize(samples: number[]) {
  if (!samples.length || !samples.every(Number.isFinite)) return null;
  const offset = median(samples);
  return {
    count: samples.length,
    offset,
    variability: median(samples.map((value) => Math.abs(value - offset))),
    suggestion: Math.round(-offset) || 0,
  };
}

/** Match each click once. Ignore warm-up beats and hits outside half a beat. */
export function capture(periodMs: number) {
  const clicks: number[] = [];
  const samples = new Map<number, number>();
  return {
    schedule(timestamp: number) {
      clicks.push(timestamp);
    },
    hit(timestamp: number) {
      const target = clicks.find(
        (time) => Math.abs(timestamp - time) < Math.min(250, periodMs / 2),
      );
      if (target !== undefined && !samples.has(target))
        samples.set(target, timestamp - target);
      return samples.size;
    },
    result: () => summarize([...samples.values()]),
  };
}
