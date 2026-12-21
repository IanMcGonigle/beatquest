import { useEffect, useState } from "react";
import type { MidiEngine } from "../../midi/engine";
import { pads } from "../../drums/pads";
import { byInstrument, type DrumConfig } from "../../drums/mapping";
import { KitPicture } from "./KitPicture";

const steps = [...pads].sort((a, b) => Number(a.optional) - Number(b.optional));
export function Wizard({
  midi,
  connected,
  finish,
}: {
  midi: MidiEngine;
  connected: boolean;
  finish: (config: DrumConfig) => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [step, setStep] = useState(0);
  const reviewing = answers.length === steps.length;
  function record(note: number | null) {
    const updated = answers.slice();
    updated[step] = note;
    setAnswers(updated);
    setStep(reviewing ? steps.length : step + 1);
  }
  const [heard, setHeard] = useState<number[]>([]);
  const [retry, setRetry] = useState(0);
  const current = steps[step];
  useEffect(() => {
    setHeard([]);
    if (!connected || !current) return;
    const notes = new Set<number>();
    let timer: number | undefined;
    let listening = true;
    const stop = midi.subscribe((event) => {
      if (!listening || event.type !== "note-on") return;
      notes.add(event.note);
      // Wait for crosstalk before offering a single candidate.
      timer ??= window.setTimeout(() => {
        listening = false;
        setHeard([...notes]);
      }, 180);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [midi, connected, current, retry]);
  if (!current)
    return (
      <div className="space-y-4">
        <h3>Nice playing! Ready to save?</h3>
        <p>
          This will replace your kit map. Skipped pads will be blank. Tap a drum
          name to change it.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {steps.map((pad, i) => (
            <button
              key={pad.id}
              style={{ color: pad.color }}
              onClick={() => setStep(i)}
            >
              {pad.name} · {answers[i] === null ? "Skipped" : answers[i]}
            </button>
          ))}
        </div>

        <button
          className="cta"
          onClick={() =>
            finish({
              version: 1,
              notes: byInstrument((pad) => {
                const note = answers[steps.indexOf(pad)];
                return note == null ? [] : [note];
              }),
            })
          }
        >
          Save my kit
        </button>
      </div>
    );
  if (!connected)
    return <p>Plug your kit back in to keep going. Your steps are safe.</p>;
  const candidate = heard[0];
  const duplicate =
    candidate === undefined
      ? undefined
      : steps[answers.findIndex((note, i) => note === candidate && i !== step)];
  return (
    <div className="grid md:grid-cols-2 items-center gap-4">
      <KitPicture active={current.id} />
      <div className="space-y-4">
        <p>
          Step {step + 1} of {steps.length}
        </p>
        <progress
          className="w-full accent-teal-300"
          max={steps.length}
          value={step}
        />
        <div aria-live="polite">
          <h3 style={{ color: current.color }} className="text-3xl">
            {current.name}
          </h3>
          {candidate === undefined ? (
            <p>{current.hint}</p>
          ) : heard.length > 1 ? (
            <p>I heard a few notes ({heard.join(", ")}). Try one gentle hit.</p>
          ) : duplicate ? (
            <p>
              Note {candidate} already belongs to {duplicate.name}. Try again or
              go back to change it.
            </p>
          ) : (
            <p>
              I heard note {candidate}. Was that your{" "}
              {current.name.toLowerCase()}?
            </p>
          )}
        </div>
        {candidate !== undefined && !duplicate && heard.length === 1 && (
          <button className="cta" onClick={() => record(candidate)}>
            {reviewing ? "Yes, update!" : "Yes, next!"}
          </button>
        )}
        <div className="flex gap-3 flex-wrap">
          {candidate !== undefined && (
            <button onClick={() => setRetry(retry + 1)}>Try again</button>
          )}
          {step > 0 || reviewing ? (
            <button
              onClick={() => setStep(reviewing ? steps.length : step - 1)}
            >
              Back
            </button>
          ) : null}
          {current.optional && (
            <button onClick={() => record(null)}>Skip</button>
          )}
        </div>
      </div>
    </div>
  );
}
