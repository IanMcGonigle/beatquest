import { useEffect, useRef, useState } from "react";
import { pads, type Instrument } from "../../drums/pads";
import type { Hits } from "../../input/hits";

export const defaults: Record<Instrument, string> = {
  crash: "Q",
  openHat: "A",
  closedHat: "S",
  pedal: "Z",
  snare: "F",
  rim: "V",
  kick: "J",
  highTom: "R",
  midTom: "U",
  floorTom: "L",
  ride: "P",
  bell: "O",
};
const storageKey = "beat-quest-keys";
function valid(keys: typeof defaults) {
  const values = pads.map((p) => keys?.[p.id]);
  return (
    values.every((v) => typeof v === "string" && /^[A-Z0-9]$/.test(v)) &&
    new Set(values).size === pads.length
  );
}
export function useKeys(hits: Hits) {
  const [keys, setKeys] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (valid(saved)) return saved as typeof defaults;
    } catch {
      /* Use defaults when storage is unavailable. */
    }
    return defaults;
  });
  useEffect(() => {
    function play(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (
        e.target instanceof Element &&
        e.target.closest(
          'input,textarea,select,[contenteditable],[role="textbox"],dialog',
        )
      )
        return;
      if (e.repeat) {
        if (e.key === "Enter" && e.target instanceof HTMLButtonElement)
          e.preventDefault();
        return;
      }
      const pad = pads.find((p) => keys[p.id] === e.key.toUpperCase());
      if (pad) {
        e.preventDefault();
        hits.emit({
          instrument: pad.id,
          source: "keyboard",
          velocity: 100,
          timestamp: e.timeStamp,
        });
      }
    }
    window.addEventListener("keydown", play);
    return () => window.removeEventListener("keydown", play);
  }, [hits, keys]);
  function save(next: typeof defaults) {
    setKeys(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Session only. */
    }
  }
  return { keys, save };
}
export function KeyEditor({ keys, save }: ReturnType<typeof useKeys>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(keys);
  return (
    <>
      <button
        onClick={() => {
          setDraft(keys);
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Change keys
      </button>
      <dialog
        onClose={() => setOpen(false)}
        ref={dialog}
        aria-labelledby="key-title"
      >
        <h2 id="key-title" className="mt-0">
          Change keys
        </h2>
        <p>Give each drum a different letter or number.</p>
        <div className="key-grid">
          {open &&
            pads.map((p) => (
              <label key={p.id}>
                {p.name}
                <input
                  aria-label={p.name}
                  maxLength={1}
                  value={draft[p.id]}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    setDraft({ ...draft, [p.id]: e.target.value.toUpperCase() })
                  }
                />
              </label>
            ))}
        </div>
        {!valid(draft) && (
          <p role="alert">Check for empty or repeated keys. Use A–Z or 0–9.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setDraft(defaults)}>Reset keys</button>
          <button onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            disabled={!valid(draft)}
            onClick={() => {
              save(draft);
              dialog.current?.close();
            }}
          >
            Save keys
          </button>
        </div>
      </dialog>
    </>
  );
}
