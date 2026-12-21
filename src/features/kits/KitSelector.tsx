import { useSyncExternalStore } from "react";
import type { AudioEngine } from "../../audio/engine";
import { drumIds, kits } from "../../drums/kits";
import { usePreferences } from "../../persistence/preferences";

export function KitSelector({ audio }: { audio: AudioEngine }) {
  const state = useSyncExternalStore(audio.watch, audio.snapshot);
  const { selectedSoundKit, setSoundKit } = usePreferences();
  async function choose(id: string) {
    const kit = kits.find((item) => item.id === id)!;
    await audio.activate();
    if (audio.snapshot().state === "running" && (await audio.loadKit(kit)))
      setSoundKit(id);
  }
  return (
    <section className="mt-8" aria-labelledby="sound-kits">
      <h2 id="sound-kits">Choose your sound kit</h2>
      <p>Choose a sound for every drum. Your MIDI setup stays the same.</p>
      {state.loadingKit && (
        <p role="status">
          Loading {kits.find((k) => k.id === state.loadingKit)?.name}:{" "}
          {Math.round(state.progress * 100)}%
        </p>
      )}
      {state.kitError && <p role="alert">{state.kitError}</p>}
      <div className="grid gap-4 md:grid-cols-3 mt-4">
        {kits.map((kit) => (
          <article
            key={kit.id}
            className="rounded-3xl p-5 text-slate-950"
            style={{ backgroundColor: kit.theme.color }}
          >
            <h3>
              {kit.theme.icon} {kit.name}
            </h3>
            <p>{kit.description}</p>
            <p>
              {(state.kitId ?? selectedSoundKit) === kit.id
                ? "Selected kit"
                : "Available kit"}
            </p>
            <button
              className="rounded-xl bg-slate-900 text-white p-3 my-3"
              onClick={() => void choose(kit.id)}
              disabled={state.loadingKit !== null}
            >
              Choose {kit.name}
            </button>
            <p>Preview instruments after choosing this kit:</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {drumIds.map((drum) => (
                <button
                  key={drum}
                  className="rounded-lg bg-white p-2"
                  disabled={state.kitId !== kit.id || state.state !== "running"}
                  aria-label={`Preview ${drum} in ${kit.name}`}
                  onClick={() => audio.preview(drum)}
                >
                  {drum}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
