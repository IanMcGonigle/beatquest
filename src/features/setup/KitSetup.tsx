import { useState } from "react";
import type { Kit } from "../../app/kit";
import { byInstrument, defaults, type DrumConfig } from "../../drums/mapping";
import { pads } from "../../drums/pads";
import type { MidiProps } from "../settings/MidiDiagnostics";
import { Wizard } from "./Wizard";

function fields(config: DrumConfig) {
  return byInstrument((p) => config.notes[p.id].join(", "));
}
export function KitSetup({ midi, state, kit }: MidiProps & { kit: Kit }) {
  const [mode, setMode] = useState<"start" | "wizard" | "edit" | "done">(
    "start",
  );
  const [values, setValues] = useState(() => fields(kit.config));
  const [error, setError] = useState("");
  const connected = state.connection === "connected";
  function save(config: DrumConfig) {
    try {
      kit.save(config);
      setError("");
      setMode("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    }
  }
  return (
    <section className="setup">
      <h2>My drum kit</h2>
      <div className="bg-[#181e40] rounded-3xl p-5 space-y-4">
        {mode === "start" && (
          <>
            <p>
              {connected
                ? "Connected to " +
                  state.selected?.name +
                  ". Let’s match your drums!"
                : "Connect and select a MIDI input below to start setup."}
            </p>
            <div className="flex flex-wrap gap-4">
              <button
                className="cta"
                disabled={!connected}
                onClick={() => setMode("wizard")}
              >
                Set up my kit
              </button>
              <button
                onClick={() => {
                  setValues(fields(kit.config));
                  setMode("edit");
                }}
              >
                Edit notes
              </button>
            </div>
          </>
        )}
        {mode === "wizard" && (
          <Wizard midi={midi} connected={connected} finish={save} />
        )}
        {mode === "edit" && (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              save({
                version: 1,
                notes: byInstrument(({ id }) => {
                  const value = values[id].trim();
                  return value
                    ? value
                        .split(",")
                        .map((n) => (/^\d+$/.test(n.trim()) ? Number(n) : NaN))
                    : [];
                }),
              });
            }}
          >
            <h3>Note map · {state.selected?.name ?? "Default for new kits"}</h3>
            <p>
              Enter notes from 0 to 127, separated by commas. Leave blank to
              turn a pad off. Each note can belong to just one pad.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {pads.map((pad) => (
                <label key={pad.id} style={{ color: pad.color }}>
                  {pad.name}
                  <input
                    className="block w-full rounded-xl bg-[#0c1029] p-3 text-white"
                    value={values[pad.id]}
                    onChange={(e) => {
                      setError("");
                      setValues({ ...values, [pad.id]: e.target.value });
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-4">
              <button className="cta">Save notes</button>
              <button
                type="button"
                onClick={() => {
                  setValues(fields(defaults()));
                  setError("");
                }}
              >
                Use General MIDI
              </button>
            </div>
          </form>
        )}
        {error && (
          <p role="alert" className="text-amber-200">
            {error}
          </p>
        )}
        {mode === "done" ? (
          <>
            <h3>★ Kit saved!</h3>
            <p>Try your drums in Free Play.</p>
            <button onClick={() => setMode("start")}>Done</button>
          </>
        ) : (
          mode !== "start" && (
            <button
              onClick={() => {
                setError("");
                setMode("start");
              }}
            >
              Cancel
            </button>
          )
        )}
      </div>
    </section>
  );
}
