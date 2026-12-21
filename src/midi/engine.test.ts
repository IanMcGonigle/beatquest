import { it, expect, vi } from "vitest";
import { MidiEngine } from "./engine";
import { MockAccess, MockInput } from "./mock";
import { parseMidi } from "./messages";
import type { InstrumentInput } from "../input/events";
function parse(...bytes: number[]) {
  return parseMidi({ data: new Uint8Array(bytes), timeStamp: 12.34567 }, "kit");
}
it("preserves note data, release velocity and the browser clock", () => {
  expect(parse(0x99, 38, 127)).toEqual({
    type: "note-on",
    source: "midi",
    deviceId: "kit",
    channel: 10,
    note: 38,
    control: 38,
    value: 127,
    velocity: 127,
    timestamp: 12.34567,
  });
  expect(parse(0x80, 0, 22)).toMatchObject({
    channel: 1,
    type: "note-off",
    velocity: 22,
  });
  expect(parse(0x9f, 127, 0)).toMatchObject({
    channel: 16,
    type: "note-off",
    velocity: 0,
  });
  expect(parse(0xb9, 4, 76)).toMatchObject({
    type: "control-change",
    controller: 4,
    value: 76,
    channel: 10,
  });
  for (const bytes of [
    [0x90],
    [0x90, 128, 1],
    [0xf8],
    [0xe1, 2, 3],
    [0xf0, 2, 3],
  ])
    expect(parse(...bytes)).toBeNull();
});
it("requires explicit permission and allows retry after denial without SysEx", async () => {
  expect(new MidiEngine().snapshot().supported).toBe(false);
  const access = new MockAccess();
  access.request.mockRejectedValueOnce(
    new DOMException("Blocked", "SecurityError"),
  );
  const midi = new MidiEngine(access.request);
  expect(access.request).not.toHaveBeenCalled();
  await midi.enable();
  expect(midi.snapshot().permission).toBe("denied");
  await midi.enable();
  expect(access.request).toHaveBeenCalledWith({ sysex: false });
  expect(midi.snapshot().permission).toBe("granted");
});
it("routes only the chosen device, reconnects by ID and cleans up both streams", async () => {
  const access = new MockAccess(),
    a = new MockInput("a"),
    b = new MockInput("b");
  access.connect(a);
  const midi = new MidiEngine(access.request);
  const input: InstrumentInput = midi;
  const one = vi.fn(),
    two = vi.fn(),
    change = vi.fn();
  const stop = input.subscribe(one);
  midi.subscribe(two);
  const unwatch = midi.watch(change);
  await midi.enable();
  access.connect(b);
  expect(midi.snapshot().devices.map((d) => d.id)).toEqual(["a", "b"]);
  midi.select("a");
  await Promise.resolve();
  const hit = [0x90, 41, 88];
  b.send(hit);
  a.send(hit);
  expect(one).toHaveBeenCalledTimes(1);
  expect(two).toHaveBeenCalledTimes(1);
  stop();
  midi.select("b");
  await Promise.resolve();
  expect(a.close).toHaveBeenCalledOnce();
  a.send(hit);
  b.send(hit);
  expect(one).toHaveBeenCalledTimes(1);
  expect(two).toHaveBeenCalledTimes(2);
  access.disconnect(b);
  expect(midi.snapshot()).toMatchObject({
    connection: "waiting",
    selected: { id: "b" },
  });
  b.send(hit);
  const replacement = new MockInput("b");
  access.connect(replacement);
  await Promise.resolve();
  expect(midi.snapshot().connection).toBe("connected");
  replacement.send(hit);
  expect(two).toHaveBeenCalledTimes(3);
  unwatch();
  change.mockClear();
  midi.select(null);
  expect(change).not.toHaveBeenCalled();
  midi.select("a");
  await Promise.resolve();
  midi.dispose();
  a.send(hit);
  access.connect(b);
  expect(two).toHaveBeenCalledTimes(3);
  expect(midi.snapshot().devices).toEqual([]);
});
it("ignores late access and late port opens", async () => {
  const access = new MockAccess(),
    a = new MockInput("a");
  access.connect(a);
  const midi = new MidiEngine(access.request);
  const pending = midi.enable();
  midi.dispose();
  await pending;
  expect(midi.snapshot().permission).toBe("not requested");
  await midi.enable();
  midi.select("a");
  midi.select(null);
  await Promise.resolve();
  expect(midi.snapshot().connection).toBe("disconnected");
});
it("recovers from input open failure", async () => {
  const access = new MockAccess(),
    a = new MockInput("a");
  access.connect(a);
  a.open.mockRejectedValueOnce(new Error());
  const midi = new MidiEngine(access.request);
  await midi.enable();
  midi.select("a");
  await Promise.resolve();
  expect(midi.snapshot().connection).toBe("failed");
  midi.select("a");
  await Promise.resolve();
  expect(midi.snapshot().connection).toBe("connected");
});
