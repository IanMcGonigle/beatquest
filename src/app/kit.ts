import { useMemo, useState } from "react";
import {
  createMapper,
  type DrumConfig,
  type DrumEvent,
} from "../drums/mapping";
import { loadKit, saveKit } from "../persistence/kits";
import type { MidiEngine } from "../midi/engine";

export function useKit(midi: MidiEngine, id: string | null) {
  const [revision, refresh] = useState(0);
  return useMemo(() => {
    const config = loadKit(id);
    const map = createMapper(config);
    return {
      config,
      save(next: DrumConfig) {
        saveKit(id, next);
        refresh((n) => n + 1);
      },
      subscribe(listener: (event: DrumEvent) => void) {
        return midi.subscribe((message) => {
          const event = map(message);
          if (event) listener(event);
        });
      },
    };
  }, [id, midi, revision]);
}
export type Kit = ReturnType<typeof useKit>;
