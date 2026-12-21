import { createMapper, defaults, type DrumConfig } from "../drums/mapping";
const key = (id: string | null) => "beat-quest-kit:" + JSON.stringify(id);
export function loadKit(id: string | null): DrumConfig {
  try {
    const raw =
      localStorage.getItem(key(id)) ??
      (id === null ? null : localStorage.getItem(key(null)));
    if (raw) {
      const config: DrumConfig = JSON.parse(raw);
      createMapper(config);
      return config;
    }
  } catch {
    /* Ignore invalid, newer or inaccessible data until an explicit save. */
  }
  return defaults();
}
export function saveKit(id: string | null, config: DrumConfig) {
  createMapper(config);
  try {
    localStorage.setItem(key(id), JSON.stringify(config));
  } catch {
    throw new Error(
      "Could not save this kit. Check browser storage and try again.",
    );
  }
}
