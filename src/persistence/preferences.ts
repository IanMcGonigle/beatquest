import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { VelocityCurve } from "../audio/engine";
type AudioPreferences = {
  masterVolume: number;
  muted: boolean;
  velocityCurve: VelocityCurve;
};
export const usePreferences = create<
  {
    labels: boolean;
    selectedSoundKit: string;
    setSoundKit: (id: string) => void;
    toggle: () => void;
    setAudio: (values: Partial<AudioPreferences>) => void;
  } & AudioPreferences
>()(
  persist(
    (set) => ({
      labels: true,
      selectedSoundKit: "rock",
      setSoundKit: (selectedSoundKit) => set({ selectedSoundKit }),
      masterVolume: 0.8,
      muted: false,
      velocityCurve: "linear",
      toggle: () => set((state) => ({ labels: !state.labels })),
      setAudio: (values) => set(values),
    }),
    { name: "beat-quest-preferences" },
  ),
);
