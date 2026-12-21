import { describe, expect, it, vi } from "vitest";
import { kits, validateKit, selectLayer } from "../drums/kits";
import { AudioEngine } from "./engine";
function setup() {
  const sources: {
    buffer: AudioBuffer | null;
    onended: (() => void) | null;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }[] = [];
  const gains: {
    gain: { value: number };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }[] = [];
  const context = {
    state: "suspended",
    currentTime: 2,
    sampleRate: 1000,
    baseLatency: 0.01,
    outputLatency: 0.02,
    destination: {},
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    close: vi.fn(async () => {}),
    resume: vi.fn(async () => {
      context.state = "running";
    }),
    createGain: vi.fn(() => {
      const gain = {
        gain: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      gains.push(gain);
      return gain;
    }),
    createBuffer: vi.fn((_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    })),
    createBufferSource: vi.fn(() => {
      const source = {
        buffer: null,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      sources.push(source);
      return source;
    }),
    decodeAudioData: vi.fn(async () => ({}) as AudioBuffer),
  };
  const factory = vi.fn(() => context as unknown as AudioContext);
  return { context, factory, sources, gains, audio: new AudioEngine(factory) };
}
describe("audio engine", () => {
  it("activates once, overlaps samples, applies settings and cleans up", async () => {
    const { audio, context, factory, sources, gains } = setup();
    expect(audio.preview("kick")).toBe(false);
    await audio.activate();
    await audio.activate();
    expect(factory).toHaveBeenCalledOnce();
    expect(context.resume).toHaveBeenCalledOnce();
    audio.setMasterVolume(0.5);
    audio.setMuted(true);
    expect(gains[0]?.gain.value).toBe(0);
    audio.setMuted(false);
    expect(gains[0]?.gain.value).toBe(0.5);
    audio.setInstrumentVolume("snare", 0.5);
    audio.setVelocityCurve("hard");
    expect(audio.preview("snare", 64)).toBe(true);
    audio.preview("snare", 127);
    expect(gains[1]!.gain.value).toBeCloseTo((64 / 127) ** 2 * 0.5);
    expect(sources).toHaveLength(2);
    sources[0]!.onended?.();
    expect(sources[0]!.disconnect).toHaveBeenCalledOnce();
    audio.dispose();
    expect(sources[1]!.stop).toHaveBeenCalled();
    expect(context.close).toHaveBeenCalledOnce();
  });
  it("schedules, chokes open hats and limits polyphony", async () => {
    const { audio, sources } = setup();
    await audio.activate();
    audio.schedule({ instrument: "open-hat", velocity: 100, timestamp: 0 }, 3);
    audio.schedule(
      { instrument: "closed-hat", velocity: 100, timestamp: 0 },
      4,
    );
    expect(sources[0]!.start).toHaveBeenCalledWith(3);
    expect(sources[0]!.stop).toHaveBeenCalledWith(4);
    audio.setMaxPolyphony(1);
    expect(sources[0]!.disconnect).toHaveBeenCalled();
    audio.preview("kick");
    expect(sources[1]!.stop).toHaveBeenCalled();
  });
  it("handles suspended contexts and sample decode errors", async () => {
    const { audio, context } = setup();
    await audio.activate();
    context.state = "suspended";
    expect(audio.preview("kick")).toBe(false);
    context.decodeAudioData.mockRejectedValueOnce(new Error());
    expect(await audio.loadSample("kick", new ArrayBuffer(8))).toBe(false);
    expect(audio.snapshot().error).toContain("sample");
    await audio.activate();
    expect(audio.snapshot().state).toBe("running");
  });
  it("validates manifests and selects velocity layers", () => {
    expect(kits.every(validateKit)).toBe(true);
    expect(validateKit({ ...kits[0], version: 2 })).toBe(false);
    const bad = structuredClone(kits[0]!);
    bad.instruments.kick!.layers[0]!.max = 50;
    expect(validateKit(bad)).toBe(false);
    const kick = kits[0]!.instruments.kick!;
    expect(selectLayer(kick, 63)?.max).toBe(63);
    expect(selectLayer(kick, 64)?.min).toBe(64);
  });
  it("round robins within each velocity layer and switches kits", async () => {
    const { audio, sources } = setup();
    await audio.activate();
    audio.preview("kick", 40);
    audio.preview("kick", 40);
    audio.preview("kick", 40);
    audio.preview("kick", 100);
    expect(sources[0]!.buffer).not.toBe(sources[1]!.buffer);
    expect(sources[0]!.buffer).toBe(sources[2]!.buffer);
    expect(sources[0]!.buffer).not.toBe(sources[3]!.buffer);
    expect(await audio.loadKit(kits[1]!)).toBe(true);
    audio.preview("kick", 40);
    expect(sources[4]!.buffer).not.toBe(sources[0]!.buffer);
    expect(audio.snapshot().kitId).toBe("electronic");
  });
  it("keeps the previous kit playable when a replacement asset fails", async () => {
    const { audio, sources } = setup();
    await audio.activate();
    const bad = structuredClone(kits[1]!);
    bad.instruments.kick!.layers[0]!.variations[0] = {
      kind: "file",
      path: "/missing.wav",
    };
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("offline"));
    try {
      expect(await audio.loadKit(bad)).toBe(false);
      expect(audio.snapshot().kitId).toBe("rock");
      expect(audio.snapshot().kitError).toContain("previous kit");
      expect(audio.preview("kick")).toBe(true);
      expect(sources).toHaveLength(1);
    } finally {
      fetchMock.mockRestore();
    }
  });
});
it("reports an unavailable audio device without preventing a retry", async () => {
  const { context } = setup();
  const factory = vi
    .fn(() => context as unknown as AudioContext)
    .mockImplementationOnce(() => {
      throw Error("no device");
    });
  const audio = new AudioEngine(factory);
  await audio.activate();
  expect(audio.snapshot().state).toBe("error");
  await audio.activate();
  expect(audio.snapshot().state).toBe("running");
  audio.dispose();
});
