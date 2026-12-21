import { useEffect, useRef } from "react";
import type { Kit } from "../../app/kit";
import { pads, type Instrument } from "../../drums/pads";
import { usePreferences } from "../../persistence/preferences";
export function FreePlay({ kit }: { kit: Kit }) {
  const labels = usePreferences((s) => s.labels);
  const buttons = useRef(new Map<Instrument, HTMLButtonElement>());
  useEffect(() => {
    const timers = new Map<Instrument, number>();
    const stop = kit.subscribe((event) => {
      if (event.type !== "note-on") return;
      const id = event.instrument;
      const button = buttons.current.get(id);
      if (!button) return;
      button.classList.add("lit");
      clearTimeout(timers.get(id));
      timers.set(
        id,
        window.setTimeout(() => button.classList.remove("lit"), 160),
      );
    });
    const elements = buttons.current;
    return () => {
      stop();
      timers.forEach((timer) => clearTimeout(timer));
      elements.forEach((el) => el.classList.remove("lit"));
    };
  }, [kit]);
  return (
    <>
      <h1>Free Play</h1>
      <p className="my-5">
        Tap a pad or play your kit to light it up. This preview is silent.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {pads.map((pad, i) => (
          <button
            ref={(el) => {
              if (el) buttons.current.set(pad.id, el);
              else buttons.current.delete(pad.id);
            }}
            className="pad"
            style={{ "--pad": pad.color } as React.CSSProperties}
            aria-label={pad.name}
            key={pad.id}
          >
            {labels ? pad.name : i + 1}
          </button>
        ))}
      </div>
    </>
  );
}
