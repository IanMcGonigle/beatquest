import type { Instrument } from "../drums/pads";
import type { subscribers } from "./events";

export interface Hit {
  instrument: Instrument;
  velocity: number;
  timestamp: number;
  source: "midi" | "keyboard" | "pointer";
}
export type Hits = ReturnType<typeof subscribers<Hit>>;
