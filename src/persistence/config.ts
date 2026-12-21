import { drumIds, kits } from "../drums/kits";
import type { Drum } from "../drums/sounds";
import type { VelocityCurve } from "../audio/engine";
import { defaults as keys, valid } from "./keyboard";
import { createMapper, type DrumConfig } from "../drums/mapping";
import { pads } from "../drums/pads";

export const initial = {
  labels: true,
  reducedMotion: false,
  selectedSoundKit: "rock",
  masterVolume: 0.8,
  muted: false,
  adjustmentMs: 0,
  velocityCurve: "linear" as VelocityCurve,
  keys,
  midiId: null as string | null,
  volumes: Object.fromEntries(drumIds.map((d) => [d, 1])) as Record<
    Drum,
    number
  >,
};
export type Preferences = typeof initial;
const preferenceKey = "beat-quest-preferences";
const legacyKeys = "beat-quest-keys";
const prefix = "beat-quest-kit:";
const volume = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1;
const device = (id: unknown) =>
  id === null || (typeof id === "string" && id.length > 0);
function exact(value: unknown, fields: string[]) {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((k) => Object.hasOwn(value, k))
  );
}
function check(state: Preferences) {
  if (
    !exact(state, Object.keys(initial)) ||
    typeof state.labels !== "boolean" ||
    typeof state.reducedMotion !== "boolean" ||
    typeof state.muted !== "boolean" ||
    !kits.some((k) => k.id === state.selectedSoundKit) ||
    !volume(state.masterVolume) ||
    !Number.isInteger(state.adjustmentMs) ||
    Math.abs(state.adjustmentMs) > 250 ||
    !["soft", "linear", "hard"].includes(state.velocityCurve) ||
    !device(state.midiId) ||
    !exact(state.volumes, drumIds) ||
    !drumIds.every((d) => volume(state.volumes[d])) ||
    !exact(state.keys, Object.keys(keys)) ||
    !valid(state.keys)
  )
    throw Error("Invalid settings.");
  return state;
}
export function write(state: Preferences, storage = localStorage) {
  storage.setItem(
    preferenceKey,
    JSON.stringify({ version: 1, state: check(state) }),
  );
}
export function read(storage: Storage) {
  const record = JSON.parse(
    storage.getItem(preferenceKey) ?? '{"version":0,"state":{}}',
  );
  if (record.version === 1) return check(record.state);
  if (record.version !== 0) throw Error("Unknown settings version.");
  const next = { ...initial, ...record.state };
  try {
    const saved = JSON.parse(storage.getItem(legacyKeys) ?? "null");
    if (exact(saved, Object.keys(keys)) && valid(saved)) next.keys = saved;
  } catch {
    /* Keep the default keys. */
  }
  check(next);
  write(next, storage);
  storage.removeItem(legacyKeys);
  return next as Preferences;
}

type Profile = { id: string | null; config: DrumConfig };
function profile({ id, config }: Profile) {
  if (
    !device(id) ||
    !exact(config, ["version", "notes"]) ||
    !exact(
      config.notes,
      pads.map((p) => p.id),
    )
  )
    throw Error("Invalid profile.");
  createMapper(config);
  return { id, config };
}
function owned(storage: Storage) {
  return Object.keys(storage).filter(
    (k) => k === preferenceKey || k === legacyKeys || k.startsWith(prefix),
  );
}
export function backup(state: Preferences, storage = localStorage) {
  const profiles: Profile[] = [];
  for (const key of owned(storage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      profiles.push(
        profile({
          id: JSON.parse(key.slice(prefix.length)),
          config: JSON.parse(storage.getItem(key)!),
        }),
      );
    } catch {
      /* Skip corrupt profiles just as loadKit falls back to defaults. */
    }
  }
  return JSON.stringify(
    { format: "beat-quest", version: 1, state: check(state), profiles },
    null,
    2,
  );
}
export function restore(json: string, storage = localStorage) {
  const data = JSON.parse(json);
  if (
    !exact(data, ["format", "version", "state", "profiles"]) ||
    data.format !== "beat-quest" ||
    data.version !== 1 ||
    !Array.isArray(data.profiles)
  )
    throw Error("Invalid backup.");
  const state = check(data.state);
  const profiles: Profile[] = data.profiles.map(profile);
  if (new Set(profiles.map((p) => p.id)).size !== profiles.length)
    throw Error("Duplicate kit.");
  const before = owned(storage).map((k) => [k, storage.getItem(k)!] as const);
  try {
    before.forEach(([k]) => storage.removeItem(k));
    write(state, storage);
    profiles.forEach(({ id, config }) =>
      storage.setItem(prefix + JSON.stringify(id), JSON.stringify(config)),
    );
  } catch (error) {
    owned(storage).forEach((k) => storage.removeItem(k));
    before.forEach(([k, v]) => storage.setItem(k, v));
    throw error;
  }
}
export function reset() {
  restore(
    JSON.stringify({
      format: "beat-quest",
      version: 1,
      state: initial,
      profiles: [],
    }),
  );
}
