import { useSyncExternalStore } from "react";
import { AudioEngine, type VelocityCurve } from "../../audio/engine";
import { usePreferences } from "../../persistence/preferences";
export function AudioSettings({ audio }: { audio: AudioEngine }) {
  const state = useSyncExternalStore(audio.watch, audio.snapshot);
  const { masterVolume, muted, velocityCurve, setAudio } = usePreferences();
  return (
    <section className="card mt-8">
      <div>
        <h2>Audio</h2>
        <p>
          Audio: {state.state}. Enable audio with a button press before playing.
        </p>
        <button className="cta" onClick={() => void audio.activate()}>
          Enable audio
        </button>
        {state.error && <p role="alert">{state.error}</p>}
        <label>
          Master volume{" "}
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={masterVolume}
            onChange={(e) => setAudio({ masterVolume: Number(e.target.value) })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={muted}
            onChange={(e) => setAudio({ muted: e.target.checked })}
          />{" "}
          Mute audio
        </label>
        <label>
          Velocity sensitivity{" "}
          <select
            value={velocityCurve}
            onChange={(e) =>
              setAudio({ velocityCurve: e.target.value as VelocityCurve })
            }
          >
            <option value="soft">Soft</option>
            <option value="linear">Linear</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <p>
          Browser-reported context latency:{" "}
          {state.baseLatency === null
            ? "unavailable"
            : `${(state.baseLatency * 1000).toFixed(1)} ms`}
          . Output latency:{" "}
          {state.outputLatency === null
            ? "unavailable"
            : `${(state.outputLatency * 1000).toFixed(1)} ms`}
          . These are not measured end-to-end latency.
        </p>
        <button onClick={() => audio.preview("snare")}>Preview snare</button>
      </div>
    </section>
  );
}
