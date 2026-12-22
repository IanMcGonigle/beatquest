import { useEffect, useRef, useState } from "react";
import { unlock, clock, voice, audible } from "../audio/synth";
import { ppq } from "../music/chart";
import { Transport, type Sound } from "../music/transport";
import type { Chart } from "../music/chart";
export function usePlayback() {
  const current = useRef<Transport>();
  const [status, set] = useState("idle");
  const timer = useRef<number>();
  function stop() {
    clearInterval(timer.current);
    current.current?.stop();
    current.current = undefined;
    set("idle");
  }
  function pause() {
    current.current?.pause();
    set("paused");
  }
  function resume() {
    unlock();
    current.current?.resume();
    set("playing");
  }
  function start(
    chart: Chart,
    options: {
      loop?: boolean;
      guide?: boolean;
      click?: boolean;
      end: () => void;
      effect?: (sound: Sound, time: number) => [Sound, number];
      tail?: number;
      band?: string;
    },
  ) {
    stop();
    const c = unlock(),
      output = voice();
    const transport = new Transport(
      chart,
      clock,
      (s, t, tick) => {
        if (typeof s === "string" && options.band && tick >= 0) {
          output.band(options.band, tick / ppq, t);
          if (!options.click) return;
        }
        output.play(...(options.effect?.(s, t) ?? [s, t]));
      },
      output.cancel,
      options.loop,
      options.guide,
      options.band ? true : options.click,
    );
    current.current = transport;
    function pump() {
      if (current.current !== transport || !transport.running) return;
      if (!audible() || document.hidden) {
        pause();
        return;
      }
      transport.pump();
      if (
        !transport.loop &&
        (transport.elapsed - transport.size) * transport.step >=
          (options.tail ?? 0)
      ) {
        stop();
        options.end();
      }
    }
    function begin() {
      if (current.current !== transport) return;
      transport.restart();
      set("playing");
      timer.current = window.setInterval(pump, 25);
    }
    if (c.state === "running") begin();
    else {
      set("starting");
      void c.resume().then(begin).catch(stop);
    }
  }
  useEffect(() => {
    function hide() {
      if (document.hidden && current.current?.running) pause();
    }
    const lost = () => {
      if (current.current?.running) pause();
    };
    window.addEventListener("kitlost", lost);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("kitlost", lost);
      document.removeEventListener("visibilitychange", hide);
      clearInterval(timer.current);
      current.current?.stop();
      current.current = undefined;
    };
  }, []);
  return { current, status, start, stop, pause, resume };
}
