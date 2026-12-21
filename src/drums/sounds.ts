import type { Instrument } from "./pads";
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
export const sounds: Record<Instrument, Drum> = {
  kick: "kick",
  snare: "snare",
  rim: "snare",
  closedHat: "closed-hat",
  pedal: "closed-hat",
  openHat: "open-hat",
  highTom: "high-tom",
  midTom: "mid-tom",
  floorTom: "floor-tom",
  crash: "crash",
  ride: "ride",
  bell: "ride",
};
