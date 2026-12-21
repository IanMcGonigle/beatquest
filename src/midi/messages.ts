import type { InstrumentInputEvent } from "../input/events";
interface MidiBase extends InstrumentInputEvent<"midi"> {
  readonly channel: number;
  readonly control: number;
}
export interface MidiNote extends MidiBase {
  readonly type: "note-on" | "note-off";
  readonly note: number;
  readonly velocity: number;
}
export interface MidiControlChange extends MidiBase {
  readonly type: "control-change";
  readonly controller: number;
}
export type MidiEvent = MidiNote | MidiControlChange;

export function parseMidi(
  { data, timeStamp }: Pick<MIDIMessageEvent, "data" | "timeStamp">,
  deviceId: string,
): MidiEvent | null {
  if (data?.length !== 3) return null;
  const [status, control, value] = data;
  if (
    status === undefined ||
    control === undefined ||
    value === undefined ||
    control > 127 ||
    value > 127
  )
    return null;
  const base = {
    source: "midi" as const,
    deviceId,
    timestamp: timeStamp,
    channel: (status & 15) + 1,
    control,
    value,
  };
  switch (status & 0xf0) {
    case 0x80:
    case 0x90:
      return {
        ...base,
        type: status < 0x90 || value === 0 ? "note-off" : "note-on",
        note: control,
        velocity: value,
      };
    case 0xb0:
      return { ...base, type: "control-change", controller: control };
    default:
      return null;
  }
}
