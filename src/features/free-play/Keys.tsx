import { useEffect, useRef, useState } from "react";
import { pads } from "../../drums/pads";
import type { Hits } from "../../input/hits";

import { defaults, valid } from "../../persistence/keyboard";
import { usePreferences } from "../../persistence/preferences";
export function useKeys(hits: Hits) {
  const { keys, change } = usePreferences();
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
    change({ keys: next });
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
                  onKeyDown={(e) => {
                    if (
                      !e.ctrlKey &&
                      !e.metaKey &&
                      !e.altKey &&
                      /^[a-z0-9]$/i.test(e.key)
                    ) {
                      e.preventDefault();
                      setDraft({ ...draft, [p.id]: e.key.toUpperCase() });
                    }
                  }}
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
