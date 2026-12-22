import { reduced, label, monitor, useHits, unlock } from "../../app/sound";
import { useState, useEffect, useRef } from "react";
import type { Kit } from "../../app/kit";

import { pads, type Instrument } from "../../drums/pads";
import { drums, levels, ppq, type Chart, type Level } from "../../music/chart";
import { KitPicture } from "../setup/KitPicture";
import { Game } from "../gameplay/Play";
import { worlds } from "./content";
import {
  adapt,
  advice,
  complete,
  historyFor,
  lessons,
  load,
  next,
  persist,
  read,
  reset,
  session,
  type Lesson,
  type Progress,
} from "./progress";
import { appUrl, routePath } from "../../ui/paths";
export function Continue() {
  const p = load(),
    last = p.attempts.at(-1);
  return (
    <div className="studio">
      <div className="tools">
        <a className="go" href={appUrl("/continue")}>
          Continue Learning · {next(p).title}
        </a>
        <a href={appUrl("/practice")}>Quick Practice</a>
        <a href={appUrl("/play")}>Play a Rhythm</a>
        <a href={appUrl("/sequencer")}>Create a Beat</a>
      </div>
      <p>
        {last
          ? "Last check · " +
            lessons.find((l) => l.id === last.id)!.title +
            " · " +
            last.accuracy +
            "%"
          : "Meet your drums in Learn!"}
      </p>
    </div>
  );
}
export function School({ kit }: { kit: Kit }) {
  const path = routePath(location.pathname);
  const [p, set] = useState(load),
    [lesson, choose] = useState<Lesson | undefined>(() =>
      path === "/continue" ? next(p) : undefined,
    ),
    [minutes, setMinutes] = useState(path === "/practice" ? 5 : 0),
    [warning, setWarning] = useState("");
  const parent = path === "/parents";
  function store(value: Progress) {
    set(value);
    try {
      persist(value);
      setWarning("");
    } catch {
      setWarning("Storage full. Progress is available only on this screen.");
    }
  }
  const recommended = next(p);
  const done = lessons.filter((l) => complete(p, l));
  function open(l: Lesson) {
    choose(l);
    window.scrollTo?.(0, 0);
  }
  if (lesson)
    return (
      <>
        <p>{warning}</p>
        <Runner
          key={lesson.id}
          kit={kit}
          l={lesson}
          p={p}
          save={store}
          exit={() => choose(undefined)}
          open={open}
        />
      </>
    );
  return (
    <section className="studio">
      <h1>{parent ? "Parent dashboard" : "Drum School"}</h1>
      <p>
        {done.length} of {lessons.length} lessons complete ·{" "}
        {worlds[recommended.world]![0]}
      </p>
      <button className="go" onClick={() => open(recommended)}>
        Continue Learning · {recommended.title}
      </button>
      {warning && <p role="alert">{warning}</p>}
      {parent ? (
        <Dashboard p={p} save={store} clear={() => set(reset())} />
      ) : (
        <>
          <h2>Quick Practice</h2>
          <p>
            Choose a plan. Repeat each activity for about the time shown. Stop
            whenever you like.
          </p>
          <div className="tools">
            {[5, 10, 15].map((n) => (
              <button
                aria-pressed={n === minutes}
                key={n}
                onClick={() => setMinutes(n)}
              >
                {n} minutes
              </button>
            ))}
          </div>
          {minutes > 0 && (
            <div className="tiles">
              {session(p, minutes).map((a) => (
                <button key={a.name} onClick={() => open(a.lesson)}>
                  {a.name} · {a.lesson.title} · {a.seconds} seconds
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="tiles">
        {worlds.map(([name, icon, color], i) => {
          const group = lessons.filter((l) => l.world === i),
            n = group.filter((l) => done.includes(l)).length;
          return (
            <article key={name} className="tile" style={{ borderColor: color }}>
              <h3 style={{ color }}>
                {icon} {name}
              </h3>
              <progress max={group.length} value={n} aria-label={name} /> {n}/
              {group.length}
              {group.map((l) => {
                const attempts = historyFor(p, l);
                return (
                  <button className="lesson" key={l.id} onClick={() => open(l)}>
                    {done.includes(l)
                      ? "✓ "
                      : group.find((x) => !done.includes(x)) === l
                        ? "→ "
                        : ""}
                    {l.title}
                    <p>{l.goal}</p>
                    {attempts.length > 0 && (
                      <span>
                        {Math.max(...attempts.map((a) => a.accuracy))}% ·{" "}
                        {"★".repeat(Math.max(...attempts.map((a) => a.stars)))}{" "}
                        · Best tempo{" "}
                        {Math.max(
                          0,
                          ...attempts
                            .filter((a) => a.accuracy >= l.pass)
                            .map((a) => a.bpm),
                        ) || "—"}
                      </span>
                    )}
                  </button>
                );
              })}
            </article>
          );
        })}
      </div>
    </section>
  );
}
function Dashboard({
  p,
  save,
  clear,
}: {
  p: Progress;
  save: (p: Progress) => void;
  clear: () => void;
}) {
  const [error, setError] = useState("");
  const skills = lessons
    .filter((l) => historyFor(p, l).length >= 3)
    .map((l) => ({
      l,
      avg:
        historyFor(p, l)
          .slice(-3)
          .reduce((sum, a) => sum + a.accuracy, 0) / 3,
    }))
    .sort((a, b) => a.avg - b.avg);
  return (
    <>
      <h2>Practice at a glance</h2>
      <p>
        {Math.floor(p.seconds / 60)} min {p.seconds % 60} s in lessons ·{" "}
        {p.started.length} lessons tried
      </p>
      <p>
        A steady beat means leaving even spaces between taps. Accuracy counts
        taps that matched the drum and time. Extra taps lower it. Scores cannot
        tell us about grip or musical expression.
      </p>
      <p>Based on the last three checks for each goal</p>
      <p>Strongest · {skills.at(-1)?.l.goal ?? "Keep exploring"}</p>
      <p>
        Practise ·{" "}
        {skills
          .filter((s) => s.avg < 75)
          .map((s) => s.l.goal)
          .join(", ") || "Try the next goal"}
      </p>
      <h3>Recent lesson visits</h3>
      {p.sessions
        ?.slice(-5)
        .reverse()
        .map((s) => (
          <p key={s.id + s.at}>
            {new Date(s.at).toLocaleString()} ·{" "}
            {lessons.find((l) => l.id === s.id)!.title} ·{" "}
            {Math.floor(s.seconds / 60)} min {s.seconds % 60} s
          </p>
        ))}
      <h3>Recent checks · newest first</h3>
      {p.attempts
        .slice(-10)
        .reverse()
        .map((a, i) => (
          <div key={i}>
            {new Date(a.at).toLocaleString()} ·{" "}
            {lessons.find((l) => l.id === a.id)!.goal} · {a.bpm} beats per
            minute · <progress max={100} value={a.accuracy} /> {a.accuracy}%
          </div>
        ))}
      <div className="tools">
        <a
          download="school.json"
          href={
            "data:application/json," + encodeURIComponent(JSON.stringify(p))
          }
        >
          Export progress
        </a>
        <label>
          Import progress{" "}
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              try {
                const f = e.target.files![0]!;
                if (f.size > 15000000) throw Error();
                const incoming = read(await f.text());
                if (confirm("Replace learning progress?")) save(incoming);
                setError("");
              } catch {
                setError("Check progress file and version.");
              }
            }}
          />
        </label>
        <button
          onClick={() => {
            if (confirm("Reset only learning progress?")) clear();
          }}
        >
          Reset progress
        </button>
      </div>
      {error}
      <p>
        Open any lesson below to set tempo or difficulty. The arrow suggests
        where to start.
      </p>
    </>
  );
}
function Find({
  chart,
  kit,
  advance,
}: {
  chart: Chart;
  kit: Kit;
  advance: () => void;
}) {
  const [hint, setHint] = useState("");
  const [index, setIndex] = useState(0);
  const targets = [...new Set(chart.notes.map((n) => n.drum))];
  const target = targets[index]!;
  const options = pads.filter(
    (p) =>
      p.id === target ||
      p.id === "kick" ||
      p.id === "snare" ||
      p.id === "closedHat",
  );
  function hit(d: Instrument, v: number) {
    monitor(d, v);
    if (d === target) {
      if (index + 1 === targets.length) advance();
      else {
        setHint("You found " + label(d) + "!");
        setIndex(index + 1);
      }
    } else setHint("That was " + label(d) + ". Try " + label(target) + "!");
  }
  useHits(
    kit,
    options.map((p) => p.id),
    hit,
  );
  return (
    <>
      <h2>Find {label(target)}</h2>
      <p>{pads.find((p) => p.id === target)!.hint}</p>
      <KitPicture active={target} />
      <div className="tools">
        {options.map((p) => (
          <button
            key={p.id}
            style={{ color: p.color }}
            onClick={() => {
              unlock();
              hit(p.id, 95);
            }}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p aria-live="polite">{hint}</p>
    </>
  );
}
function Diagram({ chart, left }: { chart: Chart; left: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const start = performance.now();
    let frame = 0,
      previous = -1;
    function draw() {
      const cell = Math.floor(
        ((performance.now() - start) * chart.bpm * chart.grid) / 60000,
      );
      if (cell !== previous) {
        previous = cell;
        setTick(((cell * ppq) / chart.grid) % (chart.beats * chart.bars * ppq));
      }
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [chart.bpm, chart.grid, chart.beats, chart.bars]);
  const active = chart.notes.filter((n) => n.tick === tick);
  return (
    <div className="diagram">
      <div style={{ transform: left ? "scaleX(-1)" : "" }}>
        <KitPicture active={active.map((n) => n.drum)} />
      </div>
      <div>
        <div className="count">
          <span
            className="pendulum"
            style={{
              transform:
                "rotate(" + (Math.floor(tick / ppq) % 2 ? 25 : -25) + "deg)",
            }}
          >
            ♩
          </span>{" "}
          {(Math.floor(tick / ppq) % chart.beats) + 1} ·{" "}
          {["", "Quarter", "Eighth", "Triplet", "Sixteenth"][chart.grid]} notes
        </div>
        {drums(chart).map((p) => (
          <p key={p.id} style={{ color: p.color }}>
            {active.some((n) => n.drum === p.id) ? "▶ " : "○ "}
            {p.name} ·{" "}
            {active.find((n) => n.drum === p.id)?.hand
              ? active.find((n) => n.drum === p.id)?.hand === "L"
                ? "Left hand"
                : "Right hand"
              : p.id === "kick" || p.id === "pedal"
                ? (left ? "Left" : "Right") + " foot"
                : (p.id === "snare" ? !left : left)
                  ? "Left hand"
                  : "Right hand"}
          </p>
        ))}
        <div className="tools">
          {Array.from({ length: chart.beats }, (_, i) => (
            <span key={i}>
              {Array.from({ length: chart.grid }, (_, j) => (
                <b
                  key={j}
                  style={{
                    color:
                      tick % (chart.beats * ppq) === (i + j / chart.grid) * ppq
                        ? "#ffe255"
                        : "#aaa",
                  }}
                >
                  {j === 0 ? i + 1 : ["", "+", "+", "+"][j]}
                </b>
              ))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
function Runner({
  l,
  kit,
  p,
  save,
  open,
  exit,
}: {
  l: Lesson;
  kit: Kit;
  p: Progress;
  save: (p: Progress) => void;
  open: (l: Lesson) => void;
  exit: () => void;
}) {
  const [i, setI] = useState(0),
    [left, setLeft] = useState(false),
    [bpm, setBpm] = useState(advice(p, l).bpm),
    [level, setLevel] = useState<Level>(l.chart.level),
    [answer, setAnswer] = useState(!l.question),
    [hint, setHint] = useState("");
  const progress = useRef(p);
  progress.current = p;
  function commit(value: Progress) {
    progress.current = value;
    save(value);
  }
  useEffect(() => {
    window.speechSynthesis?.getVoices();
    const old = progress.current;
    commit({
      ...old,
      last: l.id,
      started: [...new Set([...old.started, l.id])],
    });
    const at = Date.now();
    let pending = 0;
    const flush = () => {
      if (pending) {
        const sessions = progress.current.sessions ?? [];
        const seconds =
          (sessions.find((s) => s.at === at && s.id === l.id)?.seconds ?? 0) +
          pending;
        commit({
          ...progress.current,
          sessions: [
            ...sessions.filter((s) => s.at !== at || s.id !== l.id).slice(-29),
            { id: l.id, at, seconds },
          ],
          seconds: progress.current.seconds + pending,
        });
        pending = 0;
      }
    };
    const timer = setInterval(() => {
      if (!document.hidden && ++pending === 15) flush();
    }, 1000);
    window.addEventListener("pagehide", flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", flush);
      flush();
      window.speechSynthesis?.cancel();
    };
  }, [l]);
  const step = l.steps[i]!,
    { chart, replacements } = adapt(l.chart, kit.config.notes);
  const song = {
    ...chart,
    bpm,
    level,
    notes: chart.notes.map((n) =>
      left && n.hand
        ? { ...n, hand: n.hand === "L" ? ("R" as const) : ("L" as const) }
        : n,
    ),
  };
  const last = historyFor(p, l).at(-1),
    idea = advice(p, l);
  function advance() {
    window.speechSynthesis?.cancel();
    setI(i + 1);
  }
  const lead = pads.find((p) => p.id === song.notes[0]!.drum)!;
  const q = l.question;
  return (
    <div className="studio">
      <div className="tools">
        <button onClick={exit}>Leave lesson</button>
        {i > 0 && <button onClick={() => setI(0)}>Repeat instructions</button>}
        <strong>
          {i + 1}/{l.steps.length} · {step}
        </strong>
      </div>
      {step === "Explain" ? (
        <>
          <h2>{l.title}</h2>
          <h3>
            {l.goal} · about {l.minutes} min
          </h3>
          <p>{l.text}</p>
          <p>{lead.hint}</p>
          {Array.from(replacements).map(([a, b]) => (
            <p key={a}>
              {a === b
                ? "Use the screen for " + label(a)
                : "Use " + label(b) + " for " + label(a)}
            </p>
          ))}
          {l.prior && (
            <p>
              Warm up first if you like ·{" "}
              <button
                onClick={() => open(lessons.find((x) => x.id === l.prior)!)}
              >
                {lessons.find((x) => x.id === l.prior)!.title}
              </button>
            </p>
          )}
          <Diagram chart={song} left={left} />
          <p>
            These are ideas for your hands and feet. Use what fits your kit. We
            hear notes, not which hand you use.
          </p>
          <p>
            Relax your shoulders. Sit comfortably and keep the volume gentle.
          </p>
          <div className="tools">
            <button onClick={() => setLeft(!left)}>
              {left ? "Left" : "Right"} lead · Switch
            </button>
            {window.speechSynthesis &&
              typeof SpeechSynthesisUtterance !== "undefined" && (
                <button
                  onClick={() => {
                    speechSynthesis.cancel();
                    const voice = speechSynthesis
                      .getVoices()
                      .find((v) => v.localService && v.lang.startsWith("en"));
                    if (!voice) {
                      setHint("No local reading voice available.");
                      return;
                    }
                    const words = new SpeechSynthesisUtterance(
                      l.goal + ". " + l.text + " " + lead.hint,
                    );
                    words.voice = voice;
                    words.onerror = () =>
                      setHint(
                        "Reading is unavailable. Follow the words above.",
                      );
                    speechSynthesis.speak(words);
                  }}
                >
                  Read aloud
                </button>
              )}
            <label>
              Tempo {bpm}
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
                onChange={(e) => setLevel(e.target.value as Level)}
              >
                {levels.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          {hint && <p aria-live="polite">{hint}</p>}{" "}
          {q && !answer ? (
            <>
              {q.prompt}
              {q.choices.map((x, j) => (
                <button
                  key={x}
                  onClick={() =>
                    j === q.answer
                      ? (setHint(""), setAnswer(true))
                      : setHint("Count again!")
                  }
                >
                  {x}
                </button>
              ))}
            </>
          ) : (
            <button
              className="go"
              onClick={() => {
                unlock();
                advance();
              }}
            >
              Find my drum
            </button>
          )}
        </>
      ) : step === "Find" ? (
        <Find kit={kit} chart={song} advance={advance} />
      ) : step === "Celebrate" ? (
        <>
          <h2>
            {last && last.accuracy >= l.pass
              ? "Lesson complete!"
              : "Great effort!"}
          </h2>
          <p>
            {last?.accuracy}% · {"★".repeat(last?.stars ?? 0)} · {l.goal}
          </p>
          <p>
            {l.tip} {idea.tips.join(" ")} Next tempo idea · {idea.bpm}
          </p>
          <button
            onClick={() => {
              setBpm(idea.bpm);
              setI(0);
            }}
          >
            Try again
          </button>
          <button
            className="go"
            onClick={() => (next(p) === l ? exit() : open(next(p)))}
          >
            Continue Learning · {next(p).title}
          </button>
        </>
      ) : (
        <>
          <p>
            {step === "Watch"
              ? "Watch the pads and listen."
              : step === "Guided"
                ? "Play with the guide."
                : step === "Solo"
                  ? "Try it on your own."
                  : "Your turn! Match " + l.pass + "% to complete this lesson."}
          </p>
          <Game
            key={step}
            kit={kit}
            chart={song}
            band={l.band === "none" ? undefined : l.band}
            guided={step === "Guided"}
            quiet={step === "Solo" || (l.id === "alone" && step === "Check")}
            initial={
              step === "Watch"
                ? "Watch and listen"
                : step === "Check"
                  ? "Challenge"
                  : l.id === "echo"
                    ? "Call and response"
                    : "Practice"
            }
            back={() => setI(i - 1)}
            finish={(r, tempo, difficulty) => {
              setBpm(tempo);
              setLevel(difficulty);
              if (step === "Check") {
                const { accuracy, stars, early, late, parts } = r;
                const old = progress.current;
                commit({
                  ...old,
                  attempts: [
                    ...old.attempts,
                    {
                      accuracy,
                      stars,
                      early,
                      late,
                      parts,
                      id: l.id,
                      at: Date.now(),
                      bpm: tempo,
                      level: difficulty,
                    },
                  ],
                });
              }
              advance();
            }}
          />
        </>
      )}
    </div>
  );
}
