import { pads } from "../../drums/pads";
import type { Drum } from "../../drums/mapping";
import { AudioEngine } from "../../audio/engine";
import { usePreferences } from "../../persistence/preferences";
const instruments: Drum[] = [
  "crash",
  "closed-hat",
  "ride",
  "high-tom",
  "mid-tom",
  "floor-tom",
  "snare",
  "kick",
];
export function FreePlay({ audio }: { audio: AudioEngine }) {
  const labels = usePreferences((s) => s.labels);
  return (
    <>
      <h1>Free Play</h1>
      <p className="my-5">
        Enable audio, then tap a pad or play your connected kit.
      </p>
      <button className="cta" onClick={() => void audio.activate()}>
        Enable audio
      </button>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5">
        {pads.map((pad, i) => (
          <button
            className="pad"
            aria-label={pad}
            key={pad}
            onClick={() => audio.preview(instruments[i]!)}
          >
            {labels ? pad : i + 1}
          </button>
        ))}
      </div>
    </>
  );
}
