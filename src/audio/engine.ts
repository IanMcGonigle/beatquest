import type { Drum, InstrumentEvent } from "../drums/mapping";

export type VelocityCurve = "soft" | "linear" | "hard";
export interface AudioSnapshot {
  state: "off" | "loading" | "running" | "suspended" | "error";
  error: string | null;
  baseLatency: number | null;
  outputLatency: number | null;
}
type Voice = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  instrument: Drum;
  start: number;
};
const drums: Drum[] = [
  "kick",
  "snare",
  "closed-hat",
  "open-hat",
  "high-tom",
  "mid-tom",
  "floor-tom",
  "crash",
  "ride",
];
const clamp = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

/** Owns one context, its decoded buffers and all playback voices. Times are AudioContext seconds. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<Drum, AudioBuffer>();
  private voices: Voice[] = [];
  private listeners = new Set<() => void>();
  private status: AudioSnapshot = {
    state: "off",
    error: null,
    baseLatency: null,
    outputLatency: null,
  };
  private volume = 0.8;
  private muted = false;
  private curve: VelocityCurve = "linear";
  private instrumentVolumes = new Map<Drum, number>();
  private limit = 32;
  private disposed = false;
  private activation: Promise<void> | null = null;
  constructor(
    private readonly createContext: () => AudioContext = () =>
      new AudioContext(),
  ) {}
  snapshot = () => this.status;
  watch = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private update(state: AudioSnapshot["state"], error: string | null = null) {
    const c = this.context;
    this.status = {
      state,
      error,
      baseLatency: c && Number.isFinite(c.baseLatency) ? c.baseLatency : null,
      outputLatency:
        c && Number.isFinite(c.outputLatency) ? c.outputLatency : null,
    };
    this.listeners.forEach((listener) => listener());
  }
  private onStateChange = () => {
    if (!this.disposed && this.context)
      this.update(this.context.state === "running" ? "running" : "suspended");
  };
  /** Must be called directly from a user gesture. */
  activate(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.activation) return this.activation;
    try {
      if (!this.context) {
        this.context = this.createContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.context.destination);
        this.context.addEventListener("statechange", this.onStateChange);
      }
      const context = this.context;
      // Invoke resume synchronously in the gesture, before any asynchronous work.
      const resume =
        context.state === "running" ? Promise.resolve() : context.resume();
      this.update("loading");
      this.activation = (async () => {
        try {
          await resume;
          if (this.disposed) return;
          for (const drum of drums)
            if (!this.buffers.has(drum))
              this.buffers.set(drum, synthesize(context, drum));
          this.update(context.state === "running" ? "running" : "suspended");
        } catch {
          if (!this.disposed)
            this.update(
              "error",
              "Audio could not start. Try enabling audio again.",
            );
        } finally {
          this.activation = null;
        }
      })();
      return this.activation;
    } catch {
      this.update("error", "Audio is unavailable in this browser.");
      return Promise.resolve();
    }
  }
  /** Decode and cache an externally supplied sample; existing playback is unaffected. */
  async loadSample(instrument: Drum, data: ArrayBuffer): Promise<boolean> {
    if (!this.context || this.disposed) return false;
    try {
      const buffer = await this.context.decodeAudioData(data.slice(0));
      if (this.disposed) return false;
      this.buffers.set(instrument, buffer);
      return true;
    } catch {
      this.update("error", `Could not load the ${instrument} sample.`);
      return false;
    }
  }
  setMasterVolume(value: number) {
    this.volume = clamp(value);
    this.applyVolume();
  }
  setMuted(value: boolean) {
    this.muted = value;
    this.applyVolume();
  }
  private applyVolume() {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }
  setVelocityCurve(curve: VelocityCurve) {
    this.curve = curve;
  }
  setInstrumentVolume(instrument: Drum, value: number) {
    this.instrumentVolumes.set(instrument, clamp(value));
  }
  setMaxPolyphony(value: number) {
    this.limit = Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
    while (this.voices.length > this.limit) this.stopVoice(this.voices[0]!);
  }
  get currentTime() {
    return this.context?.currentTime ?? 0;
  }
  preview(instrument: Drum, velocity = 100) {
    return this.play({ instrument, velocity, timestamp: 0 });
  }
  play(event: InstrumentEvent) {
    return this.schedule(event, this.currentTime);
  }
  schedule(event: InstrumentEvent, time: number): boolean {
    const c = this.context,
      buffer = this.buffers.get(event.instrument);
    if (
      !c ||
      c.state !== "running" ||
      !this.master ||
      !buffer ||
      !Number.isFinite(time) ||
      !Number.isFinite(event.velocity) ||
      event.velocity <= 0
    )
      return false;
    const start = Math.max(c.currentTime, time);
    if (event.instrument === "closed-hat")
      for (const voice of [...this.voices])
        if (voice.instrument === "open-hat" && voice.start <= start)
          this.stopVoice(voice, start);
    while (this.voices.length >= this.limit) this.stopVoice(this.voices[0]!);
    const source = c.createBufferSource(),
      gain = c.createGain();
    const velocity = clamp(event.velocity / 127);
    gain.gain.value =
      (this.curve === "soft"
        ? Math.sqrt(velocity)
        : this.curve === "hard"
          ? velocity * velocity
          : velocity) * (this.instrumentVolumes.get(event.instrument) ?? 1);
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(this.master);
    const voice = { source, gain, instrument: event.instrument, start };
    this.voices.push(voice);
    source.onended = () => this.removeVoice(voice);
    source.start(start);
    return true;
  }
  private removeVoice(voice: Voice) {
    const index = this.voices.indexOf(voice);
    if (index < 0) return;
    this.voices.splice(index, 1);
    voice.source.onended = null;
    voice.source.disconnect();
    voice.gain.disconnect();
  }
  private stopVoice(voice: Voice, time = this.currentTime) {
    try {
      voice.source.stop(time);
    } catch {
      /* already stopped */
    }
    if (time <= this.currentTime) this.removeVoice(voice);
  }
  dispose() {
    this.disposed = true;
    for (const voice of [...this.voices]) this.stopVoice(voice);
    this.context?.removeEventListener("statechange", this.onStateChange);
    this.master?.disconnect();
    if (this.context) void this.context.close().catch(() => {});
    this.buffers.clear();
    this.listeners.clear();
  }
}

function synthesize(context: AudioContext, drum: Drum): AudioBuffer {
  const duration =
    drum === "crash" || drum === "ride"
      ? 1.2
      : drum === "open-hat"
        ? 0.55
        : drum === "closed-hat"
          ? 0.1
          : 0.45;
  const buffer = context.createBuffer(
      1,
      Math.ceil(context.sampleRate * duration),
      context.sampleRate,
    ),
    data = buffer.getChannelData(0);
  const tonal = drum === "kick" || drum.endsWith("tom");
  const base =
    drum === "kick"
      ? 48
      : drum === "floor-tom"
        ? 90
        : drum === "mid-tom"
          ? 125
          : 165;
  let phase = 0,
    previous = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / context.sampleRate,
      noise = Math.random() * 2 - 1;
    phase +=
      (2 * Math.PI * (base + (tonal ? 100 * Math.exp(-t * 24) : 0))) /
      context.sampleRate;
    const high = noise - previous * 0.85;
    previous = noise;
    const decay =
      drum === "closed-hat"
        ? 38
        : drum === "open-hat"
          ? 8
          : drum === "crash"
            ? 3.5
            : drum === "ride"
              ? 4
              : 12;
    data[i] =
      Math.exp(-t * decay) *
      (tonal
        ? Math.sin(phase) * 0.8 + noise * 0.06
        : drum === "snare"
          ? high * 0.35 + Math.sin(2 * Math.PI * 180 * t) * 0.25
          : high * 0.28);
  }
  return buffer;
}
