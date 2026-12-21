import { pads, type Instrument } from "../drums/pads";
export const defaults: Record<Instrument, string> = {
  crash: "Q",
  openHat: "A",
  closedHat: "S",
  pedal: "Z",
  snare: "F",
  rim: "V",
  kick: "J",
  highTom: "R",
  midTom: "U",
  floorTom: "L",
  ride: "P",
  bell: "O",
};

export function valid(keys: typeof defaults) {
  const values = pads.map((p) => keys?.[p.id]);
  return (
    values.every((v) => typeof v === "string" && /^[A-Z0-9]$/.test(v)) &&
    new Set(values).size === pads.length
  );
}
