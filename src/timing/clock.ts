/** Application time in milliseconds, audio context time in seconds. */
export function syncClock(
  audio: { readonly currentTime: number },
  now = () => performance.now(),
) {
  const before = now();
  const audioTime = audio.currentTime;
  const midpoint = (before + now()) / 2;
  return {
    toAudio: (timestamp: number) => audioTime + (timestamp - midpoint) / 1000,
    toApp: (seconds: number) => midpoint + (seconds - audioTime) * 1000,
    // Positive adjustments move a captured hit later for comparison only.
    difference: (
      timestamp: number,
      expectedSeconds: number,
      adjustmentMs = 0,
    ) =>
      timestamp -
      midpoint -
      (expectedSeconds - audioTime) * 1000 +
      adjustmentMs,
  };
}

export function meter(bpm: number, beatsPerBar: number) {
  if (
    !Number.isFinite(bpm) ||
    bpm <= 0 ||
    !Number.isSafeInteger(beatsPerBar) ||
    beatsPerBar < 1
  )
    throw new RangeError("Invalid tempo or meter");
  const period = 60 / bpm;
  return {
    seconds: (beats: number) => beats * period,
    beats: (seconds: number) => seconds / period,
    bars: (beats: number) => beats / beatsPerBar,
    position: (bar: number, beat = 0) => bar * beatsPerBar + beat,
  };
}

export interface Beat {
  index: number;
  beat: number;
  time: number;
}

/** The poller only fills the queue. Audio nodes run at absolute context times. */
export function scheduleBeats(
  audio: { readonly currentTime: number },
  bpm: number,
  beatsPerBar: number,
  schedule: (event: Beat) => () => void,
  limit = Infinity,
) {
  if (bpm < 40 || bpm > 200) throw new RangeError("Choose 40–200 BPM");
  const grid = meter(bpm, beatsPerBar);
  const origin = audio.currentTime + 0.1;
  let next = 0;
  const queued = new Map<number, () => void>();
  let timer: ReturnType<typeof setTimeout>;
  function fill() {
    const now = audio.currentTime;
    for (const time of queued.keys()) if (time < now - 0.1) queued.delete(time);
    // Skip missed deadlines after a stalled or backgrounded tab.
    next = Math.max(next, Math.ceil(grid.beats(now - origin)));
    while (next < limit) {
      const time = origin + grid.seconds(next);
      if (time > now + 0.3) break;
      queued.set(
        time,
        schedule({ index: next, beat: next % beatsPerBar, time }),
      );
      next++;
    }
    if (next < limit) timer = setTimeout(fill, 25);
  }
  fill();
  return {
    origin,
    grid,
    stop() {
      clearTimeout(timer);
      queued.forEach((cancel) => cancel());
      queued.clear();
    },
  };
}
