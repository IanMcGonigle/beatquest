import type { InstrumentInputEvent } from "../input/events";

export type Drum =
  | "kick"
  | "snare"
  | "closed-hat"
  | "open-hat"
  | "high-tom"
  | "mid-tom"
  | "floor-tom"
  | "crash"
  | "ride";
export interface InstrumentEvent {
  instrument: Drum;
  velocity: number;
  timestamp: number;
}
const notes: Record<number, Drum> = {
  35: "kick",
  36: "kick",
  38: "snare",
  40: "snare",
  42: "closed-hat",
  44: "closed-hat",
  46: "open-hat",
  48: "high-tom",
  50: "high-tom",
  45: "mid-tom",
  47: "mid-tom",
  41: "floor-tom",
  43: "floor-tom",
  49: "crash",
  57: "crash",
  51: "ride",
  59: "ride",
};
export function mapInput(event: InstrumentInputEvent): InstrumentEvent | null {
  if (
    event.source !== "midi" ||
    event.type !== "note-on" ||
    typeof event.control !== "number" ||
    event.value <= 0
  )
    return null;
  const instrument = notes[event.control];
  return instrument
    ? { instrument, velocity: event.value, timestamp: event.timestamp }
    : null;
}
