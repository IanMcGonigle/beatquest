import { create } from "zustand";
import { persist } from "zustand/middleware";
export const usePreferences = create<{ labels: boolean; toggle: () => void }>()(
  persist(
    (set) => ({
      labels: true,
      toggle: () => set((state) => ({ labels: !state.labels })),
    }),
    { name: "beat-quest-preferences" },
  ),
);
