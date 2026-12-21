import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import type { AudioEngine } from "../../audio/engine";
import type { MidiState } from "../../midi/engine";
import { kits } from "../../drums/kits";
import { pads, type Instrument } from "../../drums/pads";
import type { Hits } from "../../input/hits";
import { usePreferences } from "../../persistence/preferences";
import { appUrl } from "../../ui/paths";
import { KeyEditor, useKeys } from "./Keys";
import "./play.css";

// Centre and diameter on an 800 × 460 stage, including separate articulation targets.
const layout: Record<Instrument, [number, number, number]> = {
  crash: [113, 87, 158],
  openHat: [76, 219, 126],
  closedHat: [159, 325, 120],
  pedal: [61, 402, 100],
  highTom: [311, 97, 156],
  midTom: [487, 97, 156],
  ride: [685, 87, 158],
  bell: [730, 220, 104],
  floorTom: [647, 360, 164],
  snare: [298, 270, 164],
  rim: [257, 408, 96],
  kick: [459, 332, 182],
};
function Stage({
  hits,
  keys,
}: {
  hits: Hits;
  keys?: Record<Instrument, string>;
}) {
  const labels = usePreferences((s) => s.labels);
  const buttons = useRef(new Map<Instrument, HTMLButtonElement>());
  useEffect(() => {
    const timers = new Map<Instrument, number>();
    const elements = buttons.current;
    const stop = hits.subscribe(({ instrument, velocity }) => {
      const button = elements.get(instrument);
      if (!button) return;
      button.style.setProperty("--strength", String(velocity / 127));
      button.classList.add("lit");
      // Restart only this pad's animation on a fast roll.
      button.getAnimations?.().forEach((animation) => {
        animation.currentTime = 0;
      });
      clearTimeout(timers.get(instrument));
      timers.set(
        instrument,
        window.setTimeout(() => button.classList.remove("lit"), 190),
      );
    });
    return () => {
      stop();
      timers.forEach((t) => clearTimeout(t));
      elements.forEach((el) => el.classList.remove("lit"));
    };
  }, [hits]);
  return (
    <div className="stage">
      {pads.map((p, i) => {
        const [x, y, size] = layout[p.id];
        return (
          <button
            key={p.id}
            ref={(el) => {
              if (el) buttons.current.set(p.id, el);
              else buttons.current.delete(p.id);
            }}
            className={"pad " + p.shape}
            aria-label={p.name}
            aria-keyshortcuts={keys?.[p.id]}
            style={
              {
                "--pad": p.color,
                left: x / 8 + "%",
                top: y / 4.6 + "%",
                width: size / 8 + "%",
              } as CSSProperties
            }
            onPointerDown={(e) => {
              if (e.button === 0)
                hits.emit({
                  instrument: p.id,
                  velocity: 100,
                  timestamp: e.timeStamp,
                  source: "pointer",
                });
            }}
            onClick={(e) => {
              if (e.detail === 0)
                hits.emit({
                  instrument: p.id,
                  velocity: 100,
                  timestamp: e.timeStamp,
                  source: "keyboard",
                });
            }}
          >
            <span>{labels ? p.name : i + 1}</span>
            {keys && <kbd>{keys[p.id]}</kbd>}
          </button>
        );
      })}
    </div>
  );
}
function Session({ hits }: { hits: Hits }) {
  const count = useRef<HTMLSpanElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let total = 0,
      start = 0,
      timer: number | undefined;
    const stop = hits.subscribe(() => {
      if (total++ === 0) {
        start = performance.now();
        timer = window.setInterval(() => {
          const seconds = Math.floor((performance.now() - start) / 1000);
          if (clock.current)
            clock.current.textContent = [Math.floor(seconds / 60), seconds % 60]
              .map((n) => String(n).padStart(2, "0"))
              .join(":");
        }, 1000);
      }
      if (count.current)
        count.current.textContent = total === 1 ? "1 hit" : total + " hits";
    });
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [hits]);
  return (
    <div className="session">
      <span ref={count}>0 hits</span> <span ref={clock}>00:00</span>
    </div>
  );
}
export function FreePlay({
  hits,
  audio,
  state,
}: {
  hits: Hits;
  audio: AudioEngine;
  state: MidiState;
}) {
  const prefs = usePreferences();
  const sound = useSyncExternalStore(audio.watch, audio.snapshot);
  const mapping = useKeys(hits);
  const [show, setShow] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  async function toggle() {
    try {
      setError(false);
      if (full) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      setError(true);
    }
  }
  async function choose(id: string) {
    const kit = kits.find((k) => k.id === id);
    if (kit && (await audio.loadKit(kit))) prefs.setSoundKit(id);
  }
  return (
    <div className="play" ref={root}>
      <div className="play-heading">
        <h1>Free Play</h1>
        <Session hits={hits} />
        {document.fullscreenEnabled && (
          <button onClick={() => void toggle()}>
            {full ? "Exit full screen" : "Full screen"}
          </button>
        )}
      </div>
      {error && <p role="alert">Full screen is unavailable.</p>}
      <div className="studio">
        <Stage hits={hits} keys={show ? mapping.keys : undefined} />
        <aside>
          {sound.state === "running" ? (
            <p className="ready">
              {prefs.muted
                ? "Audio muted"
                : prefs.masterVolume === 0
                  ? "Volume is zero"
                  : "Audio ready"}
            </p>
          ) : (
            <button
              className="start"
              disabled={sound.state === "loading"}
              onClick={() => void audio.activate()}
            >
              {sound.state === "loading"
                ? "Starting…"
                : sound.state === "off"
                  ? "Enable audio"
                  : "Restart audio"}
            </button>
          )}
          {(sound.error || sound.kitError) && (
            <p role="alert">{sound.error || sound.kitError}</p>
          )}
          <p>Tap a drum, press a key or play your kit.</p>
          <label>
            Sound kit
            <select
              disabled={!!sound.loadingKit}
              value={sound.kitId ?? prefs.selectedSoundKit}
              onChange={(e) => void choose(e.target.value)}
            >
              {kits.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.theme.icon} {k.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Master volume · {Math.round(prefs.masterVolume * 100)}%
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(prefs.masterVolume * 100)}
              onChange={(e) =>
                prefs.setAudio({ masterVolume: e.target.valueAsNumber / 100 })
              }
            />
          </label>
          <div className="flex gap-2">
            <button
              aria-pressed={prefs.muted}
              onClick={() => prefs.setAudio({ muted: !prefs.muted })}
            >
              {prefs.muted ? "Unmute" : "Mute"}
            </button>
            <button aria-pressed={show} onClick={() => setShow(!show)}>
              {show ? "Hide keys" : "Show keys"}
            </button>
          </div>
          <KeyEditor {...mapping} />
          <a href={appUrl("/settings")}>
            MIDI {state.connection} ·{" "}
            {state.connection === "connected" ? "Settings" : "Connect kit"}
          </a>
        </aside>
      </div>
    </div>
  );
}
