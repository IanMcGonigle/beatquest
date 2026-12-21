import type { MidiControlChange, MidiEvent, MidiNote } from "../midi/messages";
import { pads, type Instrument } from "./pads";

export type Assignments = Record<Instrument, readonly number[]>;
export interface DrumConfig {
  readonly version: 1;
  readonly notes: Assignments;
}
export type DrumEvent =
  (MidiNote & { readonly instrument: Instrument }) | MidiControlChange;

export function byInstrument<T>(get: (pad: (typeof pads)[number]) => T) {
  return Object.fromEntries(pads.map((pad) => [pad.id, get(pad)])) as Record<
    Instrument,
    T
  >;
}
export function defaults(): DrumConfig {
  return { version: 1, notes: byInstrument((pad) => [...pad.notes]) };
}
export function createMapper(config: DrumConfig) {
  if (config?.version !== 1 || !config.notes)
    throw new Error("Unknown kit format.");
  const index = new Map<number, (typeof pads)[number]>();
  for (const pad of pads) {
    const notes = config.notes[pad.id];
    if (!Array.isArray(notes)) throw new Error("Incomplete kit.");
    for (const note of notes) {
      if (!Number.isInteger(note) || note < 0 || note > 127)
        throw new Error(pad.name + " needs whole numbers from 0 to 127.");
      const owner = index.get(note);
      if (owner)
        throw new Error(
          "Note " +
            note +
            " is already on " +
            owner.name +
            ". Remove the repeat on " +
            pad.name +
            ".",
        );
      index.set(note, pad);
    }
  }
  return (event: MidiEvent): DrumEvent | null => {
    if (event.type === "control-change") return event;
    const pad = index.get(event.note);
    return pad ? { ...event, instrument: pad.id } : null;
  };
}
