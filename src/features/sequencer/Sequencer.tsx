import { keys, monitor, useHits, settings, unlock } from "../../app/sound";
import { useEffect, useReducer, useRef, useState } from "react";
import { Game } from "../gameplay/Play";
import type { Kit } from "../../app/kit";
import { usePlayback } from "../../app/playback";

import { pads, type Instrument } from "../../drums/pads";
import { library } from "../../music/library";
import { ppq, parse, slice, type Chart, type Note } from "../../music/chart";
import {
  blank,
  copy,
  edit,
  list,
  meter,
  paste,
  put,
  quantize,
  record,
  remove,
  save,
  step,
} from "./edit";
const rows = [...pads].sort((a, b) => b.notes[0]! - a.notes[0]!);
const basic: Instrument[] = [
  "kick",
  "snare",
  "closedHat",
  "highTom",
  "floorTom",
  "crash",
];
export function Sequencer({ kit }: { kit: Kit }) {
  const [h, dispatch] = useReducer(edit, undefined, () => ({
    past: [],
    now: blank(),
    future: [],
  }));
  const c = h.now;
  const [advanced, setAdvanced] = useState(false),
    [game, setGame] = useState(false),
    [index, setIndex] = useState(0),
    [clip, setClip] = useState<Note[]>(),
    [velocity, setVelocity] = useState(95),
    [accent, setAccent] = useState(false),
    [hand, setHand] = useState(""),
    [solo, setSolo] = useState<Instrument>(),
    [mute, setMute] = useState<Instrument[]>([]),
    [loop, setLoop] = useState(true),
    [snap, setSnap] = useState(false),
    [human, setHuman] = useState(false),
    [search, setSearch] = useState(""),
    [saved, setSaved] = useState(list),
    [message, setMessage] = useState(""),
    [cell, setCell] = useState(-1),
    [row, setRow] = useState<Instrument>("kick");
  const player = usePlayback(),
    take = useRef<Chart>(),
    bar = Math.min(index, c.bars - 1),
    size = c.beats * ppq,
    unit = step(c),
    busy = player.status !== "idle";
  const visible = rows.filter(
    (p) =>
      advanced || basic.includes(p.id) || c.notes.some((n) => n.drum === p.id),
  );
  useEffect(() => {
    if (!busy) return;
    let id = 0;
    function frame() {
      const t = player.current.current;
      if (t) {
        setCell(Math.floor(t.position / unit));
        if (t.position >= 0)
          setIndex(Math.min(c.bars - 1, Math.floor(t.position / size)));
      }
      id = requestAnimationFrame(frame);
    }
    frame();
    return () => cancelAnimationFrame(id);
  }, [busy, player.current, size, unit, c.bars]);
  function update(p: Partial<Chart>) {
    dispatch({ ...c, ...p });
    setMessage("");
  }
  function load(next: Chart) {
    dispatch(next);
    setIndex(0);
    setMute([]);
    setSolo(undefined);
    setClip(undefined);
    setMessage("Opened " + next.title);
  }
  function end() {
    if (take.current) {
      dispatch(take.current);
      take.current = undefined;
      setMessage("Take added · Undo to go back");
    }
    setCell(-1);
  }
  function play(
    source: Chart,
    mode: "replace" | "overdub" | "play" | "preview",
  ) {
    const rec = mode === "replace" || mode === "overdub";
    if (rec) take.current = mode === "replace" ? { ...c, notes: [] } : c;
    const song = {
      ...source,
      count: rec ? 1 : 0,
      notes: source.notes.filter(
        (n) =>
          mode === "preview" ||
          (!mute.includes(n.drum) && (!solo || solo === n.drum)),
      ),
    };
    player.start(song, {
      loop: mode === "play" && loop,
      click: rec,
      guide: mode !== "replace",
      end,
      effect: (s, t) =>
        human && !rec && typeof s !== "string"
          ? [
              {
                ...s,
                velocity: Math.max(
                  1,
                  s.velocity - Math.floor(Math.random() * 9),
                ),
              },
              t + Math.random() * 0.012,
            ]
          : [s, t],
    });
  }
  useHits(
    game ? null : kit,
    visible.map((p) => p.id),
    (drum, velocity, time) => {
      if (!busy) unlock();
      monitor(drum, velocity);
      const t = player.current.current;
      if (take.current && t?.running)
        take.current = record(
          take.current,
          {
            drum,
            velocity,
            tick: t.input(time, performance.now(), settings.offset),
          },
          snap,
        );
    },
  );
  if (game) return <Game kit={kit} chart={c} back={() => setGame(false)} />;
  const current = slice(c, bar, bar + 1).notes;
  const max = advanced ? 16 : 2;
  function generate(kind: string) {
    let notes: Note[] = [];
    for (let i = 0; i < c.beats; i++) {
      const tick = i * ppq;
      const add = (drum: Instrument) =>
        notes.push({ drum, velocity: 95, tick });
      if (kind === "Rock") {
        add("closedHat");
        add(i % 2 ? "snare" : "kick");
      } else if (kind === "Fill")
        add((["snare", "highTom", "midTom", "floorTom"] as const)[i % 4]!);
      else if (kind === "Surprise") {
        if (!i || Math.random() < 0.6) add(row);
      } else add(kind === "Kick" ? "kick" : "closedHat");
    }
    if (kind === "Surprise")
      notes = notes.concat(current.filter((n) => n.drum !== row));
    dispatch(paste(c, bar, notes));
  }
  return (
    <section className="studio">
      <h1>Create a Beat</h1>
      <div className="tools">
        {busy ? (
          <>
            <button
              className="go"
              onClick={() => {
                player.stop();
                end();
              }}
            >
              Stop
            </button>
            {player.status === "paused" && (
              <button onClick={player.resume}>Resume</button>
            )}
            <strong>
              {cell < 0
                ? "Ready " + Math.ceil(-cell / c.grid)
                : (take.current ? "Recording" : "Playing") +
                  " · Bar " +
                  (bar + 1)}
            </strong>
          </>
        ) : (
          <>
            <button className="go" onClick={() => play(c, "play")}>
              Play beat
            </button>
            <button disabled={!c.notes.length} onClick={() => setGame(true)}>
              Play as a Game
            </button>
            <button
              onClick={() => {
                try {
                  if (!c.notes.length) {
                    setMessage("Add a hit to save a playable beat.");
                    return;
                  }
                  if (
                    !saved.some((a) => a.id === c.id) ||
                    confirm("Replace saved beat?")
                  ) {
                    save(
                      c,
                      saved.some((a) => a.id === c.id),
                    );
                    setSaved(list());
                    setMessage("Beat saved!");
                  }
                } catch {
                  setMessage("Check title and browser storage. Save failed.");
                }
              }}
            >
              Save pattern
            </button>
            <button onClick={() => setAdvanced(!advanced)}>
              {advanced ? "Simple" : "Advanced"}
            </button>
            <label>
              Tempo {c.bpm}
              <input
                type="range"
                min={40}
                max={200}
                value={c.bpm}
                onChange={(e) => update({ bpm: +e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      <p aria-live="polite">{message}</p>
      <fieldset disabled={busy}>
        <div className="tools">
          <label>
            Name{" "}
            <input
              value={c.title}
              maxLength={80}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <button disabled={!h.past.length} onClick={() => dispatch("undo")}>
            Undo
          </button>
          <button disabled={!h.future.length} onClick={() => dispatch("redo")}>
            Redo
          </button>
          <button
            onClick={() => {
              if (confirm("Clear all bars?")) update({ notes: [] });
            }}
          >
            Clear pattern
          </button>
          <label>
            <input
              type="checkbox"
              checked={loop}
              onChange={() => setLoop(!loop)}
            />{" "}
            Loop
          </label>
          {Array.from({ length: c.bars }, (_, i) => (
            <button
              key={i}
              aria-pressed={i === bar}
              onClick={() => setIndex(i)}
            >
              Bar {i + 1}
            </button>
          ))}
          <button
            disabled={c.bars >= max}
            onClick={() => {
              setIndex(c.bars);
              update({ bars: c.bars + 1 });
            }}
          >
            Add bar
          </button>
        </div>
        {advanced && (
          <>
            <div className="tools">
              <label>
                Description{" "}
                <input
                  value={c.description}
                  onChange={(e) => update({ description: e.target.value })}
                />
              </label>
              <label>
                Meter{" "}
                <select
                  value={c.beats}
                  onChange={(e) => {
                    const next = meter(c, +e.target.value);
                    if (
                      next.notes.length === c.notes.length ||
                      confirm("Trim notes beyond shorter bars?")
                    ) {
                      dispatch(next);
                      setClip(undefined);
                    }
                  }}
                >
                  {[2, 3, 4, 5, 6, 7].map((i) => (
                    <option key={i} value={i}>
                      {i}/4
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Grid{" "}
                <select
                  value={c.grid}
                  onChange={(e) => update({ grid: +e.target.value })}
                >
                  {["Quarter", "Eighth", "Triplet", "Sixteenth"].map((s, i) => (
                    <option key={s} value={i + 1}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={c.bars === 16}
                onClick={() => {
                  dispatch(paste(c, c.bars, current));
                  setIndex(c.bars);
                }}
              >
                Duplicate bar
              </button>
              <button onClick={() => setClip(current)}>Copy bar</button>
              <button
                disabled={!clip}
                onClick={() => dispatch(paste(c, bar, clip!))}
              >
                Paste bar
              </button>
              <button
                disabled={c.bars === 1}
                onClick={() => {
                  if (confirm("Remove last bar?"))
                    dispatch(slice(c, 0, c.bars - 1));
                }}
              >
                Remove last bar
              </button>
            </div>
            <div className="tools">
              Paint notes · Shift-click to update
              <label>
                Velocity {velocity}
                <input
                  type="range"
                  min={1}
                  max={127}
                  value={velocity}
                  onChange={(e) => setVelocity(+e.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={accent}
                  onChange={() => setAccent(!accent)}
                />{" "}
                Accent
              </label>
              <label>
                Hand{" "}
                <select value={hand} onChange={(e) => setHand(e.target.value)}>
                  <option value="">Any</option>
                  <option>L</option>
                  <option>R</option>
                </select>
              </label>
              <button onClick={() => dispatch(quantize(c))}>Quantize</button>
              <button onClick={() => dispatch(quantize(c, true))}>
                Restore timing
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={() => setSnap(!snap)}
                />{" "}
                Snap recording
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={human}
                  onChange={() => setHuman(!human)}
                />{" "}
                Humanize playback
              </label>
              <button onClick={() => play(c, "overdub")}>Record overdub</button>
              <button
                onClick={() => {
                  if (confirm("Record over all bars?")) play(c, "replace");
                }}
              >
                Record replace
              </button>
            </div>
          </>
        )}
        {current.some((n) => n.tick % unit !== 0) && (
          <p>
            Dots between steps are kept. Change grid or quantize to edit them.
          </p>
        )}
        <div className="overflow-auto">
          <table className="machine">
            <thead>
              <tr>
                <th>Bar {bar + 1}</th>
                {Array.from({ length: size / unit }, (_, i) => (
                  <th key={i}>{i % c.grid === 0 ? 1 + i / c.grid : "·"}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((p, i) => (
                <tr key={p.id}>
                  <th style={{ color: p.color }}>
                    <button
                      onClick={() => {
                        unlock();
                        monitor(p.id);
                        setRow(p.id);
                      }}
                    >
                      {keys[i]!.toUpperCase()} {p.name}
                    </button>
                    {advanced && (
                      <>
                        <button
                          aria-label={"Mute " + p.name}
                          aria-pressed={mute.includes(p.id)}
                          onClick={() =>
                            setMute(
                              mute.includes(p.id)
                                ? mute.filter((d) => d !== p.id)
                                : [...mute, p.id],
                            )
                          }
                        >
                          M
                        </button>
                        <button
                          aria-label={"Solo " + p.name}
                          aria-pressed={solo === p.id}
                          onClick={() =>
                            setSolo(solo === p.id ? undefined : p.id)
                          }
                        >
                          S
                        </button>
                      </>
                    )}
                  </th>
                  {Array.from({ length: size / unit }, (_, j) => {
                    const tick = bar * size + j * unit,
                      n = c.notes.find(
                        (n) => n.drum === p.id && n.tick === tick,
                      );
                    return (
                      <td
                        key={j}
                        style={{
                          borderLeft: j % c.grid ? "" : "3px solid #aaa",
                        }}
                      >
                        <button
                          aria-label={p.name + " step " + (j + 1)}
                          aria-pressed={!!n}
                          className={cell === tick / unit ? "flash" : ""}
                          style={
                            n ? { background: p.color, color: "#101535" } : {}
                          }
                          onClick={(e) => {
                            unlock();
                            if (!n || e.shiftKey) monitor(p.id, velocity);
                            update({
                              notes: put(
                                c.notes,
                                {
                                  tick,
                                  drum: p.id,
                                  velocity,
                                  accent,
                                  hand: (hand as Note["hand"]) || undefined,
                                },
                                !e.shiftKey,
                              ),
                            });
                          }}
                        >
                          {n
                            ? (n.accent ? ">" : "") + (n.hand ?? "●")
                            : current.some(
                                  (a) =>
                                    a.drum === p.id &&
                                    a.tick > j * unit &&
                                    a.tick < (j + 1) * unit,
                                )
                              ? "·"
                              : ""}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tools">
          Make a bar{" "}
          {["Kick", "Hi-hat", "Rock", "Fill", "Surprise"].map((s) => (
            <button key={s} onClick={() => generate(s)}>
              {s === "Surprise" ? s + " " + row : s}
            </button>
          ))}
        </div>
        <h2>Beat library</h2>
        <div className="tools">
          <button onClick={() => load(blank())}>New beat</button>
          <label>
            Search{" "}
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label>
            Template{" "}
            <select
              value=""
              onChange={(e) => load(copy(library[+e.target.value]!))}
            >
              <option disabled value="">
                Choose
              </option>
              {library.map((a, i) => (
                <option key={a.id} value={i}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
          {advanced && (
            <>
              <a
                download="beat.json"
                href={
                  "data:application/json," +
                  encodeURIComponent(JSON.stringify(c))
                }
              >
                Export JSON
              </a>
              <label>
                Import JSON{" "}
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    try {
                      const file = e.target.files![0]!;
                      if (file.size > 2000000) throw Error();
                      load(copy(parse(await file.text())));
                    } catch {
                      setMessage(
                        "Cannot open this pattern. Check file and version.",
                      );
                    }
                  }}
                />
              </label>
            </>
          )}
        </div>
        {saved
          .filter((a) => a.title.toLowerCase().includes(search.toLowerCase()))
          .map((a) => (
            <div className="tools" key={a.id}>
              <button onClick={() => load(a)}>Open {a.title}</button>
              <button onClick={() => play(a, "preview")}>Preview</button>
              <button
                onClick={() => load({ ...copy(a), title: a.title + " copy" })}
              >
                Duplicate
              </button>
              <button
                onClick={() => {
                  if (confirm("Delete " + a.title + "?")) {
                    remove(a);
                    setSaved(list());
                  }
                }}
              >
                Delete
              </button>
            </div>
          ))}
      </fieldset>
    </section>
  );
}
