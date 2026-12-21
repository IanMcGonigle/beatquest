import { KitSelector } from "../kits/KitSelector";
import { AudioSettings } from "./AudioSettings";
import type { AudioEngine } from "../../audio/engine";
import { KitSetup } from "../setup/KitSetup";
import type { Kit } from "../../app/kit";
import { usePreferences } from "../../persistence/preferences";
import { MidiDiagnostics, type MidiProps } from "./MidiDiagnostics";
export function Settings(props: MidiProps & { kit: Kit; audio: AudioEngine }) {
  const { labels, toggle } = usePreferences();
  return (
    <>
      <h1>Settings</h1>
      <label className="card mt-8 cursor-pointer">
        <input
          type="checkbox"
          checked={labels}
          onChange={toggle}
          className="size-7 accent-teal-400"
        />
        Show drum names in Free Play
      </label>
      <AudioSettings audio={props.audio} />
      <KitSelector audio={props.audio} />
      <KitSetup
        key={JSON.stringify(props.state.selected?.id ?? null)}
        {...props}
      />
      <MidiDiagnostics {...props} />
    </>
  );
}
