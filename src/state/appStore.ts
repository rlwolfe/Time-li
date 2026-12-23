import { useStore } from "zustand";

import { AsyncStorageKeyValueStore } from "../storage/asyncStorageKeyValueStore.ts";
import { JsonRepository } from "../storage/repository.ts";
import { createAppStore } from "./createAppStore.ts";

export const appStore = createAppStore(
  new JsonRepository(new AsyncStorageKeyValueStore()),
);

export function useAppStore<T>(selector: (state: ReturnType<typeof appStore.getState>) => T): T {
  return useStore(appStore, selector);
}
