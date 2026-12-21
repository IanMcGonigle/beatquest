import { pads } from "../../drums/pads";
import { usePreferences } from "../../persistence/preferences";
export function FreePlay() {
  const labels = usePreferences((s) => s.labels);
  return (
    <>
      <h1>Free Play</h1>
      <p className="my-5">Tap a pad to light it up. This preview is silent.</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {pads.map((pad, i) => (
          <button className="pad" aria-label={pad} key={pad}>
            {labels ? pad : i + 1}
          </button>
        ))}
      </div>
    </>
  );
}
