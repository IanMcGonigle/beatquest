import {
  reduced,
  keys,
  label,
  monitor,
  useHits,
  settings,
} from "../../app/sound";
import { useEffect, useRef, useState } from "react";
import type { Kit } from "../../app/kit";

import { usePlayback } from "../../app/playback";
import { pads, type Instrument } from "../../drums/pads";
import { drums, levels, ppq, slice, type Chart } from "../../music/chart";
import { library } from "../../music/library";
import { Judge, type Result } from "../../music/score";
import type { Transport } from "../../music/transport";
export const modes = [
  "Practice",
  "Challenge",
  "Watch and listen",
  "Call and response",
] as const;
type Mode = (typeof modes)[number];
function bestKey(c: Chart) {
  return "bq-best:" + c.id + ":" + c.level;
}
export function best(c: Chart): Result | undefined {
  try {
    return JSON.parse(localStorage.getItem(bestKey(c)) ?? "null");
  } catch {
    return;
  }
}
export function saveBest(c: Chart, r: Result) {
  const old = best(c);
  if (
    !old ||
    old.accuracy < r.accuracy ||
    (old.accuracy === r.accuracy && old.score < r.score)
  )
    localStorage.setItem(bestKey(c), JSON.stringify(r));
}
export function Play({ kit }: { kit: Kit }) {
  const [choice, choose] = useState<Chart>();
  const [level, setLevel] = useState(""),
    [type, setType] = useState(""),
    [drum, setDrum] = useState(""),
    [tempo, setTempo] = useState("");
  if (choice)
    return (
      <Game
        guided
        repeatByDefault
        kit={kit}
        chart={choice}
        back={() => choose(undefined)}
      />
    );
  return (
    <section className="studio">
      <h1>Play a Rhythm</h1>
      <div className="tools">
        {(
          [
            ["Difficulty", levels, setLevel],
            ["Rhythm type", library.map((c) => c.type), setType],
            ["Instrument", pads.map((p) => p.name), setDrum],
            ["Tempo", library.map((c) => String(c.bpm)).sort(), setTempo],
          ] as const
        ).map(([name, values, set], i) => (
          <label key={name}>
            {name}{" "}
            <select
              value={[level, type, drum, tempo][i]}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">All</option>
              {[...new Set(values)].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="tiles">
        {library
          .filter(
            (c) =>
              (!level || level === c.level) &&
              (!type || type === c.type) &&
              (!drum || drums(c).some((p) => p.name === drum)) &&
              (!tempo || +tempo === c.bpm),
          )
          .map((c) => (
            <button className="tile" key={c.id} onClick={() => choose(c)}>
              <h3>{c.title}</h3>
              {c.description}
              <p>
                {c.level} · {c.bpm} BPM · {c.type}
              </p>
              {drums(c).map((p) => (
                <span key={p.id} style={{ color: p.color }}>
                  {" "}
                  {p.name}{" "}
                </span>
              ))}
              <p>
                {best(c)
                  ? "Best " +
                    best(c)!.accuracy +
                    "% " +
                    "★".repeat(best(c)!.stars)
                  : "Try it!"}
              </p>
            </button>
          ))}
      </div>
    </section>
  );
}
export function Game({
  kit,
  chart,
  back,
  initial = "Practice",
  finish,
  band,
  guided = false,
  repeatByDefault = false,
  quiet = false,
}: {
  kit: Kit;
  chart: Chart;
  back: () => void;
  initial?: Mode;
  finish?: (r: Result, bpm: number, level: Chart["level"]) => void;
  band?: string;
  guided?: boolean;
  repeatByDefault?: boolean;
  quiet?: boolean;
}) {
  const [mode, setMode] = useState<Mode>(initial),
    [bpm, setBpm] = useState(chart.bpm),
    [level, setLevel] = useState(chart.level),
    [speed, setSpeed] = useState(() => (reduced() ? 4 : 2)),
    [click, setClick] = useState(!quiet),
    [guide, setGuide] = useState(guided),
    [loop, setLoop] = useState(repeatByDefault),
    [simple, setSimple] = useState(() => !!reduced()),
    [bar, setBar] = useState(""),
    [all, setAll] = useState(false);
  const [extraLanes, show] = useState<Instrument[]>([]);
  const [result, setResult] = useState<Result>(),
    [feedback, setFeedback] = useState(""),
    [demo, setDemo] = useState(false);
  const player = usePlayback(),
    judge = useRef<Judge>(null!),
    stage = useRef<HTMLDivElement>(null);
  const active = player.status !== "idle";
  useEffect(() => {
    if (active) stage.current?.scrollIntoView?.({ block: "start" });
  }, [active]);
  const practice = mode === "Practice" || mode === "Watch and listen";
  const [from, to] = bar.split("-").map(Number);
  const song = {
    ...(practice && bar ? slice(chart, from!, to!) : chart),
    level,
    count: Math.max(1, chart.count),
    bpm,
  };
  const required = drums(player.current.current?.chart ?? song);
  const lanes = all
    ? pads
    : pads.filter((p) => required.includes(p) || extraLanes.includes(p.id));
  const cycle = useRef(0);
  const flashes = useRef(new Map<Instrument, number>());
  function run(
    watch = mode === "Watch and listen" || mode === "Call and response",
  ) {
    cycle.current = 0;
    setResult(undefined);
    setDemo(watch);
    setFeedback(watch ? "Listen first" : "Play on the gold line!");
    const j = (judge.current = new Judge(song));

    player.start(song, {
      loop: practice && loop,
      click,
      band,
      guide: watch || (guide && mode === "Practice"),
      tail: watch ? 0 : 0.24 + Math.max(0, settings.offset) / 1000,
      end() {
        if (watch && mode === "Call and response") {
          run(false);
          return;
        }
        j.expire(Infinity);
        const r = j.summary();
        if (mode === "Challenge" && !finish)
          try {
            saveBest(song, r);
          } catch {
            setFeedback("Storage full. Best could not be saved.");
          }
        if (finish) finish(r, bpm, level);
        else if (!watch) setResult(r);
      },
    });
  }
  function hit(d: Instrument, v: number, time: number) {
    const t = player.current.current;
    if (!t?.running) return;
    monitor(d, v);
    flashes.current.set(d, performance.now());
    if (t.loop && Math.floor(t.elapsed / t.size) > cycle.current) {
      cycle.current = Math.floor(t.elapsed / t.size);
      judge.current = new Judge(t.chart);
    }
    const ms =
      t.input(time, performance.now(), settings.offset) * t.step * 1000;
    if (!demo && ms >= -judge.current.limits[2]!)
      setFeedback(
        judge.current.hit(d, t.loop ? ms % (t.size * t.step * 1000) : ms),
      );
  }
  useHits(
    kit,
    lanes.map((p) => p.id),
    hit,
  );
  return (
    <div className="studio" ref={stage}>
      {!active && (
        <>
          <button onClick={back}>← Back</button>
          <h2>{chart.title}</h2>
          <p>{chart.description}</p>
        </>
      )}
      {result ? (
        <>
          <h2>
            {"★".repeat(result.stars)}
            {"☆".repeat(3 - result.stars)} You finished!
          </h2>
          <p>
            {result.score} points · {result.accuracy}% accuracy · {result.hits}{" "}
            hits · {result.missed} missed · {result.extra} extra
          </p>
          <p>
            Streak {result.streak} · Best {result.best} · {result.early} early ·{" "}
            {result.late} late
          </p>
          {result.parts.map((p) => (
            <p key={p.drum}>
              {label(p.drum)} {p.accuracy}%
            </p>
          ))}
          <p>
            {result.hits
              ? "Nice work on " + label(result.parts.at(-1)!.drum) + "!"
              : "You stayed to the end!"}{" "}
            {result.accuracy < 90
              ? "Try " + label(result.parts[0]!.drum) + " slowly next."
              : "Try five more beats per minute."}
          </p>
          {feedback.includes("Storage") && feedback}
          {mode === "Challenge" && best(song) && (
            <p>
              Personal best · {best(song)!.accuracy}% · {best(song)!.score}{" "}
              points
            </p>
          )}
          <button onClick={() => setResult(undefined)}>Try again</button>
        </>
      ) : !active ? (
        <>
          <div className="tools">
            {!finish && (
              <label>
                Mode{" "}
                <select
                  aria-label="Mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as Mode)}
                >
                  {modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Tempo {bpm} BPM{" "}
              <input
                type="range"
                min="40"
                max="200"
                value={bpm}
                onChange={(e) => setBpm(+e.target.value)}
              />
            </label>
            <label>
              Difficulty{" "}
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as Chart["level"])}
              >
                {levels.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Travel time{" "}
              <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} seconds
                  </option>
                ))}
              </select>
            </label>
            {practice && (
              <label>
                Pattern section{" "}
                <select value={bar} onChange={(e) => setBar(e.target.value)}>
                  <option value="">Whole pattern</option>
                  {Array.from({ length: chart.bars }, (_, i) => (
                    <option key={i} value={i + "-" + (i + 1)}>
                      Bar {i + 1}
                    </option>
                  ))}
                  {chart.sections?.map((s, i) => (
                    <option
                      key={s.name + i}
                      value={
                        s.bar +
                        "-" +
                        (chart.sections?.[i + 1]?.bar ?? chart.bars)
                      }
                    >
                      {s.name}
                    </option>
                  ))}
                  {chart.loop && (
                    <option value={chart.loop.join("-")}>Saved loop</option>
                  )}
                </select>
              </label>
            )}
            {(
              [
                ["Metronome", click, setClick],
                ["Simple notes", simple, setSimple],
                ["All lanes", all, setAll],
                ["Guide drums", guide, setGuide],
              ] as const
            ).map(([name, value, set], i) =>
              i === 3 && mode !== "Practice" ? null : (
                <label key={name}>
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={() => set(!value)}
                  />{" "}
                  {name}
                </label>
              ),
            )}
          </div>
          {!all && (
            <details>
              <summary>Extra lanes</summary>
              <div className="tools">
                {pads
                  .filter((p) => !required.includes(p))
                  .map((p) => (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        checked={extraLanes.includes(p.id)}
                        onChange={() =>
                          show(
                            extraLanes.includes(p.id)
                              ? extraLanes.filter((d) => d !== p.id)
                              : [...extraLanes, p.id],
                          )
                        }
                      />{" "}
                      {p.name}
                    </label>
                  ))}
              </div>
            </details>
          )}
          <p>
            {lanes
              .map((p, i) => keys[i]!.toUpperCase() + " = " + p.name)
              .join(" · ")}
          </p>
          {practice && (
            <label className="tools cursor-pointer">
              <input
                type="checkbox"
                checked={loop}
                onChange={(e) => setLoop(e.target.checked)}
              />
              Repeat until I press Stop
            </label>
          )}
          <button
            className="go"
            disabled={!song.notes.length}
            onClick={() => run()}
          >
            Start {mode}
          </button>
        </>
      ) : (
        <>
          <div className="tools">
            <button onClick={player.stop}>Stop</button>
            <button
              onClick={
                player.status === "paused" ? player.resume : player.pause
              }
            >
              {player.status === "paused" ? "Resume" : "Pause"}
            </button>
            <button onClick={() => run()}>Restart</button>
            <button
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : stage.current?.requestFullscreen?.()
              }
            >
              Full screen
            </button>
            <strong>{feedback}</strong>
          </div>
          {player.current.current && (
            <Highway
              t={player.current.current}
              cycle={cycle}
              judge={judge}
              lanes={lanes}
              speed={speed}
              simple={simple}
              demo={demo}
              flashes={flashes.current}
              hit={hit}
            />
          )}
        </>
      )}
    </div>
  );
}
function Highway({
  cycle,
  t,
  judge,
  lanes,
  speed,
  simple,
  demo,
  flashes,
  hit,
}: {
  t: Transport;
  cycle: { current: number };
  judge: { current: Judge };
  lanes: readonly (typeof pads)[number][];
  speed: number;
  simple: boolean;
  demo: boolean;
  flashes: Map<Instrument, number>;
  hit: (d: Instrument, v: number, time: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    counter = useRef<HTMLDivElement>(null),
    row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const c = canvas.current!,
      ctx = c.getContext("2d")!;
    function draw() {
      frame = requestAnimationFrame(draw);
      const pos = t.position,
        now = performance.now();
      const j = judge.current;
      const fresh = t.loop && Math.floor(t.elapsed / t.size) > cycle.current;
      const w = c.clientWidth,
        h = c.clientHeight,
        l = w / lanes.length;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const y = (tick: number) =>
        h * (0.83 - ((tick - pos) * t.step * 0.8) / speed);
      ctx.font = "bold 18px sans-serif";
      for (
        let i = Math.floor(pos / ppq);
        i <=
        Math.min(
          t.loop ? Infinity : t.size / ppq,
          (pos + speed / t.step) / ppq,
        );
        i++
      ) {
        const first = i % t.chart.beats === 0;
        ctx.fillStyle = first ? "#999fcf" : "#41486e";
        ctx.fillRect(0, y(i * ppq), w, first ? 3 : 1);
        if (first && !simple && i >= 0)
          ctx.fillText(
            String(1 + ((i / t.chart.beats) % t.chart.bars)),
            4,
            y(i * ppq) - 5,
          );
      }
      ctx.fillStyle = "#ffe255";
      ctx.fillRect(0, y(pos) - 3, w, 6);
      const repeats = t.loop ? Math.ceil((pos + speed / t.step) / t.size) : 1;
      for (let repeat = 0; repeat < repeats; repeat++)
        t.chart.notes.forEach((n, i) => {
          const tick = n.tick + repeat * t.size;
          const top = y(tick);
          if (top < -20 || top > h + 20) return;
          const index = lanes.findIndex((p) => p.id === n.drum),
            p = lanes[index]!,
            a = j.targets[i]!;
          const done = (!repeat && !fresh && a.points) || (demo && tick <= pos);
          if (demo && pos >= tick && (pos - tick) * t.step < 0.12)
            flashes.set(n.drum, now);
          ctx.fillStyle = done ? "#8cefc3" : p.color;
          const x = (index + 0.5) * l;
          ctx.beginPath();
          const width = Math.min(134, l * 0.72);
          ctx.roundRect(x - width / 2, top - 13, width, 26, 13);
          ctx.fill();
          ctx.fillStyle = "#101630";
          ctx.fillText(
            done
              ? "✓"
              : (pos - tick) * t.step * 1000 > j.limits[2]!
                ? "○"
                : simple
                  ? "●"
                  : (n.hand ?? (n.accent ? ">" : keys[index]!.toUpperCase())),
            x - 6,
            top + 6,
          );
        });
      lanes.forEach((p, i) => {
        ctx.fillStyle = "#45476a";
        ctx.fillRect(i * l, 0, 1, h);
        row.current?.children[i]?.classList.toggle(
          "flash",
          now - (flashes.get(p.id) ?? -500) < 150,
        );
      });
      counter.current!.textContent =
        pos < 0
          ? "Ready · " + Math.ceil(-pos / ppq)
          : (t.loop
              ? "Round " + (Math.floor(t.elapsed / t.size) + 1) + " · "
              : "") +
            "Bar " +
            Math.min(t.chart.bars, t.bar) +
            " · Beat " +
            t.beat +
            " · " +
            (demo ? "Watch" : "Streak " + (fresh ? 0 : j.streak));
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [cycle, t, judge, lanes, speed, simple, demo, flashes]);
  return (
    <>
      <div className="count" ref={counter} />
      <div className="overflow-auto">
        <div
          style={{
            minWidth: lanes.length * 90,
            maxWidth: Math.max(370, lanes.length * 230),
            margin: "auto",
          }}
        >
          <canvas ref={canvas} className="road" />
          <div ref={row} className="flex">
            {lanes.map((p, i) => (
              <button
                key={p.id}
                className="flex-1"
                style={{ background: p.color, color: "#101630" }}
                onPointerDown={(e) => hit(p.id, 100, e.timeStamp)}
                onClick={(e) => {
                  if (!e.detail) hit(p.id, 100, e.timeStamp);
                }}
              >
                <span aria-hidden="true">
                  {p.shape === "cymbal" ? "✳" : p.shape === "bass" ? "◉" : "◎"}
                </span>{" "}
                {keys[i]!.toUpperCase()} · {p.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
