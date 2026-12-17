"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface UiStore {
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
}

export const useUiStore = create<UiStore>()(
  persist(
    (set) => ({
      soundEnabled: true,
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
    }),
    {
      name: "family100-ui",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ soundEnabled: state.soundEnabled }),
      skipHydration: true,
    },
  ),
);
