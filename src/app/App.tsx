import { bindAudio } from "../audio/synth";
import { School } from "../features/school/School";
import { Sequencer } from "../features/sequencer/Sequencer";
import { Play } from "../features/gameplay/Play";
import { subscribers } from "../input/events";
import type { Hit } from "../input/hits";
import { useKit } from "./kit";
import { appUrl, routePath } from "../ui/paths";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import { AudioEngine } from "../audio/engine";
import { kits, drumIds } from "../drums/kits";
import { sounds } from "../drums/sounds";
import { usePreferences } from "../persistence/preferences";
import { MidiEngine } from "../midi/engine";
import { Icon } from "../ui/Icon";
import { Home } from "../features/home/Home";
import { FreePlay } from "../features/free-play/FreePlay";
import { Settings } from "../features/settings/Settings";
const pages = {
  "/learn": School,
  "/practice": School,
  "/continue": School,
  "/parents": School,
  "/sequencer": Sequencer,
  "/play": Play,
  "/": Home,
  "/free-play": FreePlay,
  "/settings": Settings,
};
const links = [
  ["Home", "/"],
  ["Free Play", "/free-play"],
  ["Sequencer", "/sequencer"],
  ["Play", "/play"],
  ["Learn", "/learn"],
  ["Play Along", null],
  ["Settings", "/settings"],
] as const;
function currentPath() {
  return routePath(location.pathname) ?? "/";
}
export function App() {
  const [midi] = useState(
    () => new MidiEngine(navigator.requestMIDIAccess?.bind(navigator)),
  );
  const [audio] = useState(() => new AudioEngine());
  const audioState = useSyncExternalStore(audio.watch, audio.snapshot);
  const {
    volumes,
    warning,
    reducedMotion,
    masterVolume,
    muted,
    velocityCurve,
    selectedSoundKit,
  } = usePreferences();
  useEffect(() => {
    if (audio.snapshot().kitId === selectedSoundKit) return;
    void audio.loadKit(
      kits.find((kit) => kit.id === selectedSoundKit) ?? kits[0]!,
    );
  }, [audio, selectedSoundKit]);
  useEffect(() => {
    audio.setMasterVolume(masterVolume);
    audio.setMuted(muted);
    audio.setVelocityCurve(velocityCurve);
  }, [audio, masterVolume, muted, velocityCurve]);
  useEffect(() => {
    for (const drum of drumIds) audio.setInstrumentVolume(drum, volumes[drum]);
  }, [audio, volumes]);
  const state = useSyncExternalStore(midi.watch, midi.snapshot);
  useEffect(() => {
    if (state.connection === "waiting" || state.connection === "failed")
      window.dispatchEvent(new Event("kitlost"));
  }, [state.connection]);
  useEffect(
    () => bindAudio(audio, () => -usePreferences.getState().adjustmentMs),
    [audio],
  );
  const kit = useKit(midi, state.selected?.id ?? null);
  const [path, setPath] = useState(currentPath);
  const [hits] = useState(() => subscribers<Hit>());
  useEffect(
    () =>
      hits.subscribe(({ instrument, velocity, timestamp }) => {
        if (["/", "/free-play", "/settings"].includes(path))
          audio.play({ instrument: sounds[instrument], velocity, timestamp });
      }),
    [audio, hits, path],
  );
  useEffect(
    () =>
      kit.subscribe((event) => {
        if (event.type === "note-on" && event.velocity > 0) hits.emit(event);
      }),
    [kit, hits],
  );

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const back = () => setPath(currentPath());
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      mounted.current = false;
      // StrictMode immediately reconnects effects on the same engine instances.
      queueMicrotask(() => {
        if (!mounted.current) {
          midi.dispose();
          audio.dispose();
        }
      });
    };
  }, [midi, audio]);
  function navigate(event: MouseEvent) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    const link =
      event.target instanceof Element ? event.target.closest("a") : null;
    if (!link || link.origin !== location.origin) return;
    const route = routePath(link.pathname);
    if (!route || !Object.hasOwn(pages, route)) return;
    event.preventDefault();
    if (path === route) return;
    history.pushState(null, "", link.pathname);
    setPath(route);
    document.documentElement.scrollTop = 0;
  }
  const Page = Object.hasOwn(pages, path)
    ? pages[path as keyof typeof pages]
    : Home;
  return (
    <div
      onClick={navigate}
      className={reducedMotion ? "reduce-motion" : undefined}
    >
      {warning && <p role="alert">{warning}</p>}
      <header>
        <div className="wrap flex flex-wrap items-center justify-between gap-4 py-5">
          <a href={appUrl("/")} className="brand flex items-center">
            <b>
              <Icon name="Free Play" size={31} />
            </b>
            Beat<span>Quest</span>
          </a>
          <div role="status" className="flex gap-3">
            <span>
              <Icon name="plug" />
              {state.connection === "connected"
                ? "Kit connected"
                : state.connection === "connecting"
                  ? "Kit connecting"
                  : "Kit disconnected"}
            </span>
            <span>
              <Icon name="mute" />
              Audio {audioState.state}
            </span>
          </div>
        </div>
      </header>
      <div className="wrap">
        <nav aria-label="Main">
          {links.map(([name, url]) =>
            url ? (
              <a
                key={name}
                href={appUrl(url)}
                aria-current={path === url ? "page" : undefined}
              >
                <Icon name={name} />
                {name}
              </a>
            ) : (
              <button disabled key={name}>
                <Icon name={name} />
                {name}
                <small aria-label="Coming soon">Soon</small>
              </button>
            ),
          )}
        </nav>
        <main>
          <Page
            key={path}
            hits={hits}
            kit={kit}
            midi={midi}
            state={state}
            audio={audio}
          />
        </main>
      </div>
    </div>
  );
}
