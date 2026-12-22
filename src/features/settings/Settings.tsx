import { appUrl } from "../../ui/paths";
import { Backup } from "./Backup";
import type { Hits } from "../../input/hits";
import { TimingPanel } from "./TimingPanel";
import { KitSelector } from "../kits/KitSelector";
import { AudioSettings } from "./AudioSettings";
import type { AudioEngine } from "../../audio/engine";
import { KitSetup } from "../setup/KitSetup";
import type { Kit } from "../../app/kit";
import { usePreferences } from "../../persistence/preferences";
import { MidiDiagnostics, type MidiProps } from "./MidiDiagnostics";
export function Settings(
  props: MidiProps & { kit: Kit; audio: AudioEngine; hits: Hits },
) {
  const { labels, toggle, reducedMotion, change } = usePreferences();
  return (
    <>
      <h1>Settings</h1>
      <a className="cta" href={appUrl("/parents")}>
        Parent dashboard
      </a>
      <label className="card mt-8 cursor-pointer">
        <input
          type="checkbox"
          checked={labels}
          onChange={toggle}
          className="size-7 accent-teal-400"
        />
        Show drum names in Free Play
      </label>
      <label className="flex items-center gap-3 mt-5">
        <input
          className="size-7"
          type="checkbox"
          checked={reducedMotion}
          onChange={(e) => change({ reducedMotion: e.target.checked })}
        />
        Reduce drum motion
      </label>
      <AudioSettings audio={props.audio} />
      <TimingPanel audio={props.audio} hits={props.hits} />
      <KitSelector audio={props.audio} />
      <KitSetup
        key={JSON.stringify(props.state.selected?.id ?? null)}
        {...props}
      />
      <MidiDiagnostics {...props} />
      <Backup />
    </>
  );
}
