import {
  kits,
  selectLayer,
  validateKit,
  type KitManifest,
  type KitInstrument,
  type Sample,
} from "../drums/kits";
import type { Drum, InstrumentEvent } from "../drums/sounds";

export type VelocityCurve = "soft" | "linear" | "hard";
export interface AudioSnapshot {
  state: "off" | "loading" | "running" | "suspended" | "error";
  error: string | null;
  baseLatency: number | null;
  outputLatency: number | null;
  kitId: string | null;
  loadingKit: string | null;
  progress: number;
  kitError: string | null;
}
type Voice = {
  group?: symbol;
  source: AudioBufferSourceNode;
  gain: GainNode;
  instrument: Drum;
  start: number;
  chokeGroup?: string;
};
const clamp = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

/** Owns one context, its decoded buffers and all playback voices. Times are AudioContext seconds. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<Drum, AudioBuffer>();
  private kitBuffers = new Map<string, AudioBuffer>();
  private activeKit: KitManifest | null = null;
  private requestedKit: KitManifest = kits[0]!;
  private requestId = 0;
  private rounds = new Map<string, number>();
  private voices: Voice[] = [];
  private listeners = new Set<() => void>();
  private status: AudioSnapshot = {
    state: "off",
    error: null,
    baseLatency: null,
    outputLatency: null,
    kitId: null,
    loadingKit: null,
    progress: 0,
    kitError: null,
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
      new AudioContext({ latencyHint: "interactive" }),
  ) {}
  snapshot = () => this.status;
  watch = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private update(state: AudioSnapshot["state"], error: string | null = null) {
    const c = this.context;
    this.status = {
      ...this.status,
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
          if (!this.activeKit) await this.loadKit(this.requestedKit);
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
  /** Load into a staging cache and switch only after every asset succeeds. */
  async loadKit(kit: KitManifest): Promise<boolean> {
    if (!validateKit(kit) || this.disposed) {
      this.kitStatus({ kitError: "Invalid kit manifest." });
      return false;
    }
    this.requestedKit = kit;
    if (!this.context) return true;
    const request = ++this.requestId,
      context = this.context;
    const entries = Object.values(kit.instruments).flatMap((inst) =>
      inst.layers.flatMap((layer) => layer.variations),
    );
    const staged = new Map<string, AudioBuffer>();
    this.kitStatus({ loadingKit: kit.id, progress: 0, kitError: null });
    try {
      for (let i = 0; i < entries.length; i++) {
        const sample = entries[i]!,
          key = sampleKey(sample);
        if (!staged.has(key)) {
          let buffer = this.kitBuffers.get(key);
          if (!buffer) {
            if (sample.kind === "procedural")
              buffer = synthesize(
                context,
                sample.sound,
                sample.style,
                sample.variation,
              );
            else {
              const response = await fetch(sample.path);
              if (!response.ok) throw new Error("download failed");
              buffer = await context.decodeAudioData(
                await response.arrayBuffer(),
              );
            }
          }
          staged.set(key, buffer);
        }
        if (request !== this.requestId || this.disposed) return false;
        this.kitStatus({ progress: (i + 1) / entries.length });
        await Promise.resolve();
      }
      this.kitBuffers = staged;
      this.activeKit = kit;
      this.rounds.clear();
      this.kitStatus({
        kitId: kit.id,
        loadingKit: null,
        progress: 1,
        kitError: null,
      });
      return true;
    } catch {
      if (request === this.requestId && !this.disposed)
        this.kitStatus({
          loadingKit: null,
          kitError: `Could not load ${kit.name}. The previous kit is still available.`,
        });
      return false;
    }
  }
  private kitStatus(update: Partial<AudioSnapshot>) {
    this.status = { ...this.status, ...update };
    this.listeners.forEach((listener) => listener());
  }
  private resolveInstrument(drum: Drum): KitInstrument | undefined {
    let instrument = this.activeKit?.instruments[drum];
    while (instrument && !instrument.layers.length && instrument.fallback)
      instrument = this.activeKit?.instruments[instrument.fallback];
    return instrument;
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
  scheduleClick(time: number, accent: boolean, volume: number) {
    const context = this.context;
    if (!context || context.state !== "running" || !this.master)
      return () => {};
    const tone = context.createOscillator();
    const envelope = context.createGain();
    tone.frequency.value = accent ? 1320 : 880;
    envelope.gain.setValueAtTime(clamp(volume) * (accent ? 0.42 : 0.26), time);
    envelope.gain.linearRampToValueAtTime(0, time + 0.045);
    tone.connect(envelope);
    envelope.connect(this.master);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
    };
    tone.start(time);
    tone.stop(time + 0.05);
    return () => tone.stop();
  }
  preview(instrument: Drum, velocity = 100) {
    return this.play({ instrument, velocity, timestamp: 0 });
  }
  play(event: InstrumentEvent) {
    return this.schedule(event, this.currentTime);
  }
  cancelGroup(group: symbol) {
    for (const voice of [...this.voices])
      if (voice.group === group) this.stopVoice(voice);
  }
  scheduleTone(hz: number, level: number, time: number) {
    const c = this.context;
    if (!c || !this.master) return () => {};
    const osc = c.createOscillator(),
      gain = c.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.48);
    osc.connect(gain).connect(this.master);
    osc.start(time);
    osc.stop(time + 0.5);
    return () => osc.stop();
  }
  schedule(event: InstrumentEvent, time: number, group?: symbol): boolean {
    const c = this.context,
      instrument = this.resolveInstrument(event.instrument),
      layer =
        instrument &&
        selectLayer(instrument, Math.min(127, Math.floor(event.velocity))),
      roundKey = `${event.instrument}:${layer?.min}`,
      variation =
        layer &&
        layer.variations[
          (this.rounds.get(roundKey) ?? 0) % layer.variations.length
        ],
      buffer =
        this.buffers.get(event.instrument) ??
        (variation && this.kitBuffers.get(sampleKey(variation)));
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
    if (instrument?.chokes?.length)
      for (const voice of [...this.voices])
        if (
          voice.chokeGroup &&
          instrument.chokes.includes(voice.chokeGroup) &&
          voice.start <= start
        )
          this.stopVoice(voice, start);
    while (this.voices.length >= this.limit) this.stopVoice(this.voices[0]!);
    this.rounds.set(roundKey, (this.rounds.get(roundKey) ?? 0) + 1);
    const source = c.createBufferSource(),
      gain = c.createGain();
    const velocity = clamp(event.velocity / 127);
    gain.gain.value =
      (this.curve === "soft"
        ? Math.sqrt(velocity)
        : this.curve === "hard"
          ? velocity * velocity
          : velocity) *
      (this.instrumentVolumes.get(event.instrument) ?? 1) *
      (instrument?.gain ?? 1);
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(this.master);
    const voice = {
      group,
      source,
      gain,
      instrument: event.instrument,
      start,
      chokeGroup: instrument?.chokeGroup,
    };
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
    this.requestId++;
    this.buffers.clear();
    this.kitBuffers.clear();
    this.rounds.clear();
    this.listeners.clear();
  }
}

function sampleKey(sample: Sample) {
  return JSON.stringify(sample);
}
function synthesize(
  context: AudioContext,
  drum: Drum,
  style: "rock" | "electronic" | "space",
  variation: number,
): AudioBuffer {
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
  const pitch =
    (style === "space" ? 1.6 : style === "electronic" ? 1.25 : 1) *
    (1 + variation * 0.025);
  let phase = 0,
    previous = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / context.sampleRate,
      noise = Math.random() * 2 - 1;
    phase +=
      (2 * Math.PI * (base * pitch + (tonal ? 100 * Math.exp(-t * 24) : 0))) /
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
      Math.exp(
        -t *
          decay *
          (style === "electronic" ? 1.35 : style === "space" ? 0.7 : 1),
      ) *
      (tonal
        ? Math.sin(phase) * 0.8 + noise * 0.06
        : drum === "snare"
          ? high * 0.35 + Math.sin(2 * Math.PI * 180 * t) * 0.25
          : high * 0.28);
  }
  return buffer;
}
