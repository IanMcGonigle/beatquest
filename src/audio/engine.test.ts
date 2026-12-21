import { describe, expect, it, vi } from "vitest";
import { AudioEngine } from "./engine";
import { mapInput } from "../drums/mapping";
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
  it("maps MIDI note on events to logical drums", () => {
    expect(
      mapInput({
        source: "midi",
        deviceId: "kit",
        timestamp: 1,
        type: "note-on",
        control: 46,
        value: 85,
      }),
    ).toEqual({ instrument: "open-hat", velocity: 85, timestamp: 1 });
    expect(
      mapInput({
        source: "midi",
        deviceId: "kit",
        timestamp: 1,
        type: "note-off",
        control: 46,
        value: 0,
      }),
    ).toBeNull();
  });
});
