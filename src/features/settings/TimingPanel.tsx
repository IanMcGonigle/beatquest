import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AudioEngine } from "../../audio/engine";
import type { Hits } from "../../input/hits";
import { usePreferences } from "../../persistence/preferences";
import { scheduleBeats, syncClock } from "../../timing/clock";
import { capture, type summarize } from "../../timing/calibration";

const latency = (seconds: number | null) =>
  seconds === null ? "Unavailable" : (seconds * 1000).toFixed(1) + " ms";
export function TimingPanel({
  audio,
  hits,
}: {
  audio: AudioEngine;
  hits: Hits;
}) {
  const sound = useSyncExternalStore(audio.watch, audio.snapshot);
  const { adjustmentMs, setAudio, masterVolume, muted } = usePreferences();
  const [tempo, setTempo] = useState(90);
  const [meter, setMeter] = useState(4);
  const [volume, setVolume] = useState(60);
  const level = useRef(volume);
  const [mode, setMode] = useState<"click" | "measure" | null>(null);
  const [index, setIndex] = useState(-1);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState<ReturnType<typeof summarize>>(null);
  const [message, setMessage] = useState("");
  const tap = useRef<(timestamp: number) => void>(() => {});
  const audible = !muted && masterVolume > 0 && volume > 0;
  const ready = sound.state === "running" && audible;
  const measuring = mode === "measure";
  const valid =
    Number.isInteger(tempo) &&
    tempo >= 40 &&
    tempo <= 200 &&
    Number.isInteger(meter) &&
    meter >= 1 &&
    meter <= 12;
  useEffect(() => {
    if (!mode) return;
    if (!ready) {
      setMode(null);
      setMessage("Sound stopped. Check audio and start again.");
      return;
    }
    const clock = syncClock(audio);
    const run = capture(60000 / tempo);
    const scheduled: number[] = [];
    const track = scheduleBeats(
      audio,
      tempo,
      meter,
      ({ time, index, beat }) => {
        if (measuring) {
          scheduled.push(index);
          if (index >= 2) run.schedule(clock.toApp(time));
        }
        return audio.scheduleClick(time, beat === 0, level.current / 100);
      },
      measuring ? 12 : Infinity,
    );
    let frame: number;
    let last = -1;
    function draw() {
      const elapsed = audio.currentTime - track.origin;
      const current = Math.floor(track.grid.beats(elapsed));
      if (measuring && elapsed > track.grid.seconds(11) + 0.32) {
        const stats = run.result();
        setResult(stats);
        setMessage(
          scheduled.length !== 12
            ? "Some clicks were missed. Try again."
            : !stats || stats.count < 4
              ? "Try again and hit at least four clicks."
              : "Calibration complete.",
        );
        if (scheduled.length !== 12) setResult(null);
        setMode(null);
        return;
      }
      if (current >= 0 && current !== last) {
        last = current;
        setIndex(Math.min(current, measuring ? 11 : Infinity));
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    tap.current = (timestamp) => setCount(run.hit(timestamp));
    const stop = measuring
      ? hits.subscribe((event) => tap.current(event.timestamp))
      : undefined;
    function hide() {
      if (document.hidden) setMode(null);
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop?.();
      tap.current = () => {};
      track.stop();
      cancelAnimationFrame(frame);
    };
  }, [mode, ready, measuring, audio, hits, tempo, meter]);
  function start(next: "measure" | "click") {
    setMessage("");
    setIndex(-1);
    setCount(0);
    if (next === "measure") setResult(null);
    setMode(next);
  }
  function adjust(value: number) {
    if (Number.isFinite(value))
      setAudio({
        adjustmentMs: Math.max(-250, Math.min(250, Math.round(value))),
      });
  }
  return (
    <section className="setup rounded-3xl bg-[#191f43] p-5 mt-6 space-y-4 text-base">
      <h2 className="mt-0">Metronome & timing</h2>
      <div className="flex flex-wrap gap-4">
        <label>
          Tempo (BPM){" "}
          <input
            className="bg-slate-950 p-2 rounded-xl w-24"
            type="number"
            min={40}
            max={200}
            value={tempo || ""}
            disabled={!!mode}
            onChange={(e) => setTempo(Number(e.target.value))}
          />
        </label>
        <label>
          Beats per bar{" "}
          <input
            className="bg-slate-950 p-2 rounded-xl w-20"
            type="number"
            min={1}
            max={12}
            value={meter || ""}
            disabled={!!mode}
            onChange={(e) => setMeter(Number(e.target.value))}
          />
        </label>
        <label>
          Click volume · {volume}%{" "}
          <input
            type="range"
            value={volume}
            onChange={(e) => {
              level.current = e.target.valueAsNumber;
              setVolume(level.current);
            }}
          />
        </label>
      </div>
      {!valid && (
        <p>Choose 40–200 BPM and 1–12 beats per bar in whole numbers.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {valid &&
          Array.from({ length: meter }, (_, i) => (
            <span
              key={i}
              aria-current={mode && index % meter === i ? "step" : undefined}
              className="rounded-full border-2 size-10 grid place-items-center aria-current:font-black aria-[current=step]:bg-yellow-300 aria-[current=step]:text-slate-950"
            >
              {i + 1}
            </span>
          ))}
      </div>
      {!ready && (
        <p>
          {!audible
            ? "Unmute and turn up both volumes first."
            : "Choose Enable audio above to hear the clicks."}
        </p>
      )}
      {mode ? (
        <button onClick={() => setMode(null)}>Stop</button>
      ) : (
        <button disabled={!valid || !ready} onClick={() => start("click")}>
          Start metronome
        </button>
      )}
      <h3>Calibrate your timing</h3>
      <p>
        Listen for two clicks. Then hit one connected drum or tap the button
        with each of the next ten clicks.
      </p>
      {measuring ? (
        <div>
          <button
            className="cta touch-manipulation"
            onPointerDown={(e) => {
              if (e.button === 0) tap.current(e.timeStamp);
            }}
            onClick={(e) => {
              if (!e.detail) tap.current(e.timeStamp);
            }}
          >
            Tap with the click
          </button>
          <p className="mt-3">
            {index < 2 ? "Listen…" : "Play along!"} {count} hits captured
          </p>
        </div>
      ) : (
        <button
          disabled={!valid || !ready || !!mode}
          onClick={() => start("measure")}
        >
          {result ? "Recalibrate" : "Start calibration"}
        </button>
      )}
      <p aria-live="polite">{message}</p>
      <p>
        This estimates your playing offset. It includes how early you anticipate
        a click or how long you take to react. It cannot measure hardware
        latency alone.
      </p>
      {result && (
        <div>
          <p>
            {result.count} hits · Median offset {result.offset.toFixed(1)} ms ·
            Typical variation {result.variability.toFixed(1)} ms
          </p>
          {result.count >= 4 && (
            <button onClick={() => adjust(result.suggestion)}>
              Apply suggested adjustment ({result.suggestion} ms)
            </button>
          )}
        </div>
      )}
      <p>
        Positive offsets mean late hits. A negative adjustment moves hits
        earlier for comparison. Your drum sound stays immediate.
      </p>
      <label className="block">
        Timing adjustment · {adjustmentMs} ms{" "}
        <input
          type="range"
          min="-250"
          max="250"
          value={adjustmentMs}
          onChange={(e) => adjust(e.target.valueAsNumber)}
        />
      </label>
      <button
        disabled={!!mode}
        onClick={() => {
          adjust(0);
          setResult(null);
          setMessage("");
        }}
      >
        Reset calibration
      </button>
      <details>
        <summary className="cursor-pointer">Timing diagnostics</summary>
        <p>Browser base latency · {latency(sound.baseLatency)}</p>
        <p>Browser output latency · {latency(sound.outputLatency)}</p>
        {valid && <p>Beat interval · {(60000 / tempo).toFixed(1)} ms</p>}
        {result ? (
          <p>
            Median absolute deviation · {result.variability.toFixed(1)} ms.
            Adjusted median · {(result.offset + adjustmentMs).toFixed(1)} ms
          </p>
        ) : (
          <p>Complete calibration to see hit statistics.</p>
        )}
      </details>
    </section>
  );
}
