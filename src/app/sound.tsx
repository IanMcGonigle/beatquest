import { usePreferences } from "../persistence/preferences";
import { useEffect, useRef, useLayoutEffect } from "react";
import { settings, unlock, live } from "../audio/synth";
import type { Kit } from "./kit";
import { pads, type Instrument } from "../drums/pads";
export const keys = "asdfghjklzxc";
export const label = (id: Instrument) => pads.find((p) => p.id === id)!.name;
export function monitor(drum: Instrument, velocity = 100) {
  live.play({ drum, velocity, tick: 0 });
}
export function useHits(
  kit: Kit | null,
  ids: Instrument[],
  hit: (d: Instrument, v: number, time: number) => void,
) {
  const latest = useRef({ ids, hit });
  useLayoutEffect(() => {
    latest.current = { ids, hit };
  }, [ids, hit]);
  useEffect(() => {
    if (!kit) return;
    const off = kit.subscribe((e) => {
      if (e.type === "note-on")
        latest.current.hit(e.instrument, e.velocity, e.timestamp);
    });
    function press(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof Element &&
          e.target.closest("input,select,textarea"))
      )
        return;
      const drum = latest.current.ids[keys.indexOf(e.key.toLowerCase())];
      if (drum) {
        e.preventDefault();
        latest.current.hit(drum, 100, e.timeStamp);
      }
    }
    window.addEventListener("keydown", press);
    return () => {
      off();
      window.removeEventListener("keydown", press);
    };
  }, [kit]);
}
export { settings, unlock };
export const reduced = () =>
  usePreferences.getState().reducedMotion ||
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
