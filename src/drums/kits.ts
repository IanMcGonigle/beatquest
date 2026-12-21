import type { Drum } from "./sounds";

export const drumIds: Drum[] = [
  "kick",
  "snare",
  "closed-hat",
  "open-hat",
  "high-tom",
  "mid-tom",
  "floor-tom",
  "crash",
  "ride",
];
export type Sample =
  | {
      kind: "procedural";
      sound: Drum;
      style: "rock" | "electronic" | "space";
      variation: number;
    }
  | { kind: "file"; path: string };
export interface Layer {
  min: number;
  max: number;
  variations: Sample[];
}
export interface KitInstrument {
  gain: number;
  layers: Layer[];
  fallback?: Drum;
  chokeGroup?: string;
  chokes?: string[];
}
export interface KitManifest {
  version: 1;
  id: string;
  name: string;
  description: string;
  category: string;
  theme: { color: string; icon: string };
  instruments: Partial<Record<Drum, KitInstrument>>;
  attribution: { license: string; author: string; details: string };
}

/** Reject malformed or ambiguous manifests before loading any assets. */
export function validateKit(value: unknown): value is KitManifest {
  if (!value || typeof value !== "object") return false;
  try {
    const k = value as KitManifest;
    if (
      k.version !== 1 ||
      !/^[a-z0-9-]+$/.test(k.id) ||
      !k.name ||
      !k.description ||
      !k.category ||
      !k.theme?.color ||
      !k.theme?.icon ||
      !k.attribution?.license ||
      !k.attribution?.author ||
      !k.attribution?.details ||
      !k.instruments ||
      typeof k.instruments !== "object"
    )
      return false;
    for (const [key, inst] of Object.entries(k.instruments)) {
      if (
        !drumIds.includes(key as Drum) ||
        !inst ||
        !Number.isFinite(inst.gain) ||
        inst.gain < 0 ||
        inst.gain > 2 ||
        !Array.isArray(inst.layers)
      )
        return false;
      if (
        inst.fallback &&
        (!drumIds.includes(inst.fallback) || inst.fallback === key)
      )
        return false;
      if (
        inst.chokeGroup !== undefined &&
        (typeof inst.chokeGroup !== "string" || !inst.chokeGroup)
      )
        return false;
      if (
        inst.chokes !== undefined &&
        (!Array.isArray(inst.chokes) ||
          inst.chokes.some((x: unknown) => typeof x !== "string" || !x))
      )
        return false;
      let next = 1;
      for (const layer of inst.layers) {
        if (
          !Number.isInteger(layer.min) ||
          !Number.isInteger(layer.max) ||
          layer.min !== next ||
          layer.max < layer.min ||
          layer.max > 127 ||
          !Array.isArray(layer.variations) ||
          !layer.variations.length
        )
          return false;
        for (const sample of layer.variations) {
          if (
            !sample ||
            (sample.kind === "file"
              ? typeof sample.path !== "string" || !sample.path
              : sample.kind === "procedural"
                ? !drumIds.includes(sample.sound) ||
                  !["rock", "electronic", "space"].includes(sample.style) ||
                  !Number.isInteger(sample.variation) ||
                  sample.variation < 0
                : true)
          )
            return false;
        }
        next = layer.max + 1;
      }
      if (inst.layers.length ? next !== 128 : !inst.fallback) return false;
    }
    for (const drum of drumIds) {
      const seen = new Set<Drum>();
      let current: Drum | undefined = drum;
      while (current) {
        if (seen.has(current)) return false;
        seen.add(current);
        const inst: KitInstrument | undefined = k.instruments[current];
        if (!inst) return false;
        if (inst.layers.length) break;
        current = inst.fallback;
      }
    }
    return true;
  } catch {
    return false;
  }
}
function makeKit(
  id: string,
  name: string,
  description: string,
  color: string,
  icon: string,
  style: "rock" | "electronic" | "space",
): KitManifest {
  return {
    version: 1,
    id,
    name,
    description,
    category: style,
    theme: { color, icon },
    attribution: {
      license: "Original project-generated audio; no third-party license",
      author: "Beat Quest project",
      details: "Procedural audio generated locally; no third-party samples.",
    },
    instruments: Object.fromEntries(
      drumIds.map((drum) => [
        drum,
        {
          gain: 1,
          ...(drum === "open-hat"
            ? { chokeGroup: "hat" }
            : drum === "closed-hat"
              ? { chokes: ["hat"] }
              : {}),
          layers: [
            {
              min: 1,
              max: 63,
              variations: [0, 1].map((variation) => ({
                kind: "procedural",
                sound: drum,
                style,
                variation,
              })),
            },
            {
              min: 64,
              max: 127,
              variations: [2, 3].map((variation) => ({
                kind: "procedural",
                sound: drum,
                style,
                variation,
              })),
            },
          ],
        },
      ]),
    ),
  };
}
export const kits: KitManifest[] = [
  makeKit(
    "rock",
    "Rock Kit",
    "A punchy acoustic-style kit for big beats.",
    "#ff8c70",
    "🥁",
    "rock",
  ),
  makeKit(
    "electronic",
    "Electronic Drum Kit",
    "Bright electronic drums for dance grooves.",
    "#78dcff",
    "⚡",
    "electronic",
  ),
  makeKit(
    "space",
    "Space Kit",
    "Playful cosmic percussion for intergalactic rhythms.",
    "#c59aff",
    "🚀",
    "space",
  ),
];
export function selectLayer(
  instrument: KitInstrument,
  velocity: number,
): Layer | undefined {
  return instrument.layers.find(
    (layer) => velocity >= layer.min && velocity <= layer.max,
  );
}
