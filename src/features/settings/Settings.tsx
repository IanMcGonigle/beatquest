import { KitSetup } from "../setup/KitSetup";
import type { Kit } from "../../app/kit";
import { usePreferences } from "../../persistence/preferences";
import { MidiDiagnostics, type MidiProps } from "./MidiDiagnostics";
export function Settings(props: MidiProps & { kit: Kit }) {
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
      <KitSetup
        key={JSON.stringify(props.state.selected?.id ?? null)}
        {...props}
      />
      <MidiDiagnostics {...props} />
    </>
  );
}
