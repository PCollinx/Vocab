/**
 * The app store: one Zustand store, persisted to AsyncStorage, built from
 * slices in ./slices. Each slice owns a group of actions; state shape and
 * defaults live in ./types and ./initialState, persistence in ./persist.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppState } from "./types";
import { initialState } from "./initialState";
import { PERSIST_VERSION, migratePersistedState, partializeState } from "./persist";
import { createProgressSlice } from "./slices/progress";
import { createWordSlice } from "./slices/words";
import { createQuizSlice } from "./slices/quiz";
import { createSettingsSlice } from "./slices/settings";
import { createAccountSlice } from "./slices/account";

export type { AppState } from "./types";
export { PERSIST_VERSION, migratePersistedState } from "./persist";

export const useAppStore = create<AppState>()(
  persist(
    (...a) => ({
      ...initialState,
      ...createProgressSlice(...a),
      ...createWordSlice(...a),
      ...createQuizSlice(...a),
      ...createSettingsSlice(...a),
      ...createAccountSlice(...a),
    }),
    {
      name: "wordwise-storage",
      storage: createJSONStorage(() => AsyncStorage),
      version: PERSIST_VERSION,
      migrate: migratePersistedState,
      onRehydrateStorage: () => (state) => {
        if (state) state.isLoading = false;
      },
      partialize: partializeState,
    },
  ),
);
