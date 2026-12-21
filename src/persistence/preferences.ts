import { create } from "zustand";
import { initial, read, write, type Preferences } from "./config";

function load() {
  try {
    return { values: read(localStorage), warning: "" };
  } catch {
    return {
      values: initial,
      warning: "Saved settings could not be read. Using defaults.",
    };
  }
}
const loaded = load();
export const usePreferences = create<
  Preferences & {
    warning: string;
    change: (values: Partial<Preferences>) => void;
    setAudio: (values: Partial<Preferences>) => void;
    toggle: () => void;
    setSoundKit: (id: string) => void;
  }
>((set, get) => {
  let values = loaded.values;
  function change(update: Partial<Preferences>) {
    values = { ...values, ...update };
    let warning = "";
    try {
      write(values);
    } catch {
      warning =
        "Settings changed for this session only. Check browser storage.";
    }
    set({ ...values, warning });
  }
  return {
    ...values,
    warning: loaded.warning,
    change,
    setAudio: change,
    toggle: () => change({ labels: !get().labels }),
    setSoundKit: (selectedSoundKit) => change({ selectedSoundKit }),
  };
});
export function currentPreferences() {
  const state = usePreferences.getState();
  return Object.fromEntries(
    Object.keys(initial).map((k) => [k, state[k as keyof Preferences]]),
  ) as Preferences;
}
