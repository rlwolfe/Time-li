import { createStore, type StoreApi } from "zustand/vanilla";

import type { CalendarDate } from "../engine/calendarDate.ts";
import { compareDates } from "../engine/calendarDate.ts";
import {
  deletePeriod as engineDeletePeriod,
  savePeriod as engineSavePeriod,
} from "../engine/entries.ts";
import { createHebrewCalendar } from "../engine/hebrewCalendar.ts";
import {
  restartCleanDays as engineRestartCleanDays,
  isValidMinimumDays,
  type HefsekChange,
  type RestartError,
} from "../engine/mikvah.ts";
import type {
  AppData,
  LanguagePreference,
  PeriodRecord,
  Settings,
  Tradition,
} from "../engine/types.ts";
import type { ValidationError } from "../engine/validation.ts";
import type { VesetSelection } from "../engine/veset.ts";
import {
  applyEstablishedVesetDecision,
  evaluateAppVeset,
} from "../engine/veset.ts";
import { emptyAppData } from "../storage/defaults.ts";
import {
  JsonRepository,
  NewerSchemaDataError,
  type LoadRepair,
  type LoadSource,
} from "../storage/repository.ts";

export type StartupStatus =
  | "idle"
  | "loading"
  | "saving"
  | "newerDataBlocked"
  | "notice"
  | "setupRequired"
  | "ready"
  | "error";

export type StartupNotice =
  | { type: "repair"; repairs: LoadRepair[] }
  | { type: "source"; source: "backup" | "empty" };

export type StoreActionResult =
  | { ok: true }
  | {
    ok: false;
    reason:
    | "notReady"
    | "invalidSetup"
    | "validation"
    | "restart"
    | "periodNotFound"
    | "saveFailed"
    | "deleteFailed";
    errors?: ValidationError[];
    restartError?: RestartError;
  };

export interface AppStoreState {
  status: StartupStatus;
  data: AppData | null;
  source: LoadSource | null;
  hadStoredData: boolean;
  repairs: LoadRepair[];
  notices: StartupNotice[];
  lastError: string | null;
  deleteAllError: string | null;
  pendingSaveStatus: "setupRequired" | "ready" | null;
  load: () => Promise<void>;
  retry: () => Promise<void>;
  retrySave: () => Promise<StoreActionResult>;
  acknowledgeNotice: () => Promise<void>;
  discardNewerData: () => Promise<void>;
  deleteAllData: () => Promise<StoreActionResult>;
  completeSetup: (
    mikvahMode: boolean,
    tradition: Tradition,
    customMinimumDays?: number,
  ) => Promise<StoreActionResult>;
  updateMikvaSettings: (
    mikvahMode: boolean,
    tradition: Tradition,
    customMinimumDays: number,
  ) => Promise<StoreActionResult>;
  updateVesetSelection: (
    selection: VesetSelection,
  ) => Promise<StoreActionResult>;
  updateLanguagePreference: (
    language: LanguagePreference,
  ) => Promise<StoreActionResult>;
  savePeriod: (
    period: PeriodRecord,
    today: CalendarDate,
  ) => Promise<StoreActionResult>;
  deletePeriod: (periodId: string) => Promise<StoreActionResult>;
  restartCleanDays: (
    periodId: string,
    day: CalendarDate,
    change: HefsekChange,
    minimumDays: number,
    today: CalendarDate,
  ) => Promise<StoreActionResult>;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createAppStore(repository: JsonRepository): StoreApi<AppStoreState> {
  return createStore<AppStoreState>((set, get) => {
    const commit = async (
      data: AppData,
      successStatus: "setupRequired" | "ready" = "ready",
    ): Promise<StoreActionResult> => {
      set({
        data,
        lastError: null,
        pendingSaveStatus: successStatus,
        status: "saving",
      });
      try {
        await repository.save(data);
        set({ status: successStatus, lastError: null, pendingSaveStatus: null });
        return { ok: true };
      } catch (error) {
        const status = error instanceof NewerSchemaDataError ? "newerDataBlocked" : "error";
        set({ status, lastError: messageOf(error) });
        return { ok: false, reason: "saveFailed" };
      }
    };

    return {
      status: "idle",
      data: null,
      source: null,
      hadStoredData: false,
      repairs: [],
      notices: [],
      lastError: null,
      deleteAllError: null,
      pendingSaveStatus: null,

      load: async () => {
        set({
          status: "loading",
          lastError: null,
          deleteAllError: null,
          notices: [],
          pendingSaveStatus: null,
        });
        try {
          const result = await repository.load();
          const notices: StartupNotice[] = [];
          if (result.repairs.length > 0) {
            notices.push({ type: "repair", repairs: result.repairs });
          }
          if (result.source === "backup") {
            notices.push({ type: "source", source: "backup" });
          } else if (result.source === "empty" && result.hadStoredData) {
            notices.push({ type: "source", source: "empty" });
          }

          const status: StartupStatus = result.newerDataFound
            ? "newerDataBlocked"
            : notices.length > 0
              ? "notice"
              : result.source === "empty"
                ? "setupRequired"
                : "ready";
          set({
            data: result.data,
            source: result.source,
            hadStoredData: result.hadStoredData,
            repairs: result.repairs,
            notices,
            status,
            pendingSaveStatus: null,
          });
        } catch (error) {
          set({ status: "error", lastError: messageOf(error) });
        }
      },

      retry: async () => {
        await get().load();
      },

      retrySave: async () => {
        const { data, deleteAllError, pendingSaveStatus, status } = get();
        if (
          status !== "error" ||
          data === null ||
          pendingSaveStatus === null ||
          deleteAllError !== null
        ) {
          return { ok: false, reason: "notReady" };
        }
        return commit(data, pendingSaveStatus);
      },

      acknowledgeNotice: async () => {
        const state = get();
        if (state.status !== "notice" || state.notices.length === 0) return;
        const notices = state.notices.slice(1);
        if (notices.length > 0) {
          set({ notices, status: "notice" });
          return;
        }

        if (state.repairs.length > 0 && state.data !== null) {
          await commit(
            state.data,
            state.source === "empty" ? "setupRequired" : "ready",
          );
          return;
        }

        set({
          notices: [],
          status: state.source === "empty" ? "setupRequired" : "ready",
        });
      },

      discardNewerData: async () => {
        if (get().status !== "newerDataBlocked") return;
        set({ status: "loading", lastError: null, pendingSaveStatus: null });
        try {
          await repository.discardNewerData();
          await get().load();
        } catch (error) {
          set({ status: "error", lastError: messageOf(error) });
        }
      },

      deleteAllData: async () => {
        const state = get();
        const retryingDelete = state.deleteAllError !== null;
        if (
          state.data === null ||
          (retryingDelete
            ? state.status !== "error" || state.pendingSaveStatus !== "ready"
            : state.status !== "ready")
        ) {
          return { ok: false, reason: "notReady" };
        }

        set({
          status: "saving",
          pendingSaveStatus: "ready",
          lastError: null,
          deleteAllError: null,
        });
        try {
          await repository.deleteAllData();
          set({
            status: "setupRequired",
            data: emptyAppData(),
            source: "empty",
            hadStoredData: false,
            repairs: [],
            notices: [],
            lastError: null,
            deleteAllError: null,
            pendingSaveStatus: null,
          });
          return { ok: true };
        } catch (error) {
          const message = messageOf(error);
          set({
            status: "error",
            lastError: message,
            deleteAllError: message,
            pendingSaveStatus: "ready",
          });
          return { ok: false, reason: "deleteFailed" };
        }
      },

      completeSetup: async (mikvahMode, tradition, customMinimumDays) => {
        const { data, status } = get();
        if (status !== "setupRequired" || data === null) {
          return { ok: false, reason: "notReady" };
        }
        const commonSettings = {
          language: data.settings.language,
          themeMode: data.settings.themeMode,
          showHebrewDates: data.settings.showHebrewDates,
          showMultipleFuturePeriods: data.settings.showMultipleFuturePeriods,
          mikvahMode,
          vesetSelection: data.settings.vesetSelection,
        };
        let settings: Settings;
        if (tradition === "custom") {
          if (
            customMinimumDays === undefined ||
            !isValidMinimumDays(customMinimumDays)
          ) {
            return { ok: false, reason: "invalidSetup" };
          }
          settings = { ...commonSettings, tradition, customMinimumDays };
        } else {
          settings = { ...commonSettings, tradition };
        }
        return commit({ ...data, settings });
      },

      updateMikvaSettings: async (mikvahMode, tradition, customMinimumDays) => {
        const { data, status } = get();
        if (status !== "ready" || data === null) {
          return { ok: false, reason: "notReady" };
        }

        const commonSettings = {
          language: data.settings.language,
          themeMode: data.settings.themeMode,
          showHebrewDates: data.settings.showHebrewDates,
          showMultipleFuturePeriods: data.settings.showMultipleFuturePeriods,
          mikvahMode,
          vesetSelection: data.settings.vesetSelection,
        };
        let settings: Settings;
        if (tradition === "custom") {
          if (!isValidMinimumDays(customMinimumDays)) {
            return { ok: false, reason: "invalidSetup" };
          }
          settings = { ...commonSettings, tradition, customMinimumDays };
        } else {
          settings = { ...commonSettings, tradition };
        }
        return commit({ ...data, settings });
      },

      updateVesetSelection: async (selection) => {
        const { data, status } = get();
        if (status !== "ready" || data === null || !data.settings.mikvahMode) {
          return { ok: false, reason: "notReady" };
        }

        const selectedData: AppData = {
          ...data,
          settings: { ...data.settings, vesetSelection: selection },
        };
        const decision =
          selection === "trackAll"
            ? evaluateAppVeset(selectedData, createHebrewCalendar())
            : null;
        const nextData = applyEstablishedVesetDecision(selectedData, decision);
        return commit(nextData);
      },

      updateLanguagePreference: async (language) => {
        const { data, status } = get();
        if (status !== "ready" || data === null) {
          return { ok: false, reason: "notReady" };
        }
        return commit({
          ...data,
          settings: { ...data.settings, language },
        });
      },

      savePeriod: async (period, today) => {
        const { data, status } = get();
        if (status !== "ready" || data === null) {
          return { ok: false, reason: "notReady" };
        }
        const isNewPeriod = !data.periods.some((existing) => existing.id === period.id);
        const result = engineSavePeriod(data, period, today);
        if (!result.ok) {
          return { ok: false, reason: "validation", errors: result.errors };
        }
        const shouldEvaluate =
          isNewPeriod &&
          result.data.settings.mikvahMode &&
          result.data.settings.vesetSelection === "trackAll";
        const decision = shouldEvaluate
          ? evaluateAppVeset(result.data, createHebrewCalendar())
          : null;
        const nextData = shouldEvaluate
          ? applyEstablishedVesetDecision(result.data, decision)
          : result.data;
        return commit(nextData);
      },

      deletePeriod: async (periodId) => {
        const { data, status } = get();
        if (status !== "ready" || data === null) {
          return { ok: false, reason: "notReady" };
        }
        const result = engineDeletePeriod(data, periodId);
        if (!result.ok) return { ok: false, reason: "periodNotFound" };
        return commit(result.data);
      },

      restartCleanDays: async (periodId, day, change, minimumDays, today) => {
        const { data, status } = get();
        if (status !== "ready" || data === null) {
          return { ok: false, reason: "notReady" };
        }
        const period = data.periods.find((candidate) => candidate.id === periodId);
        if (period === undefined) return { ok: false, reason: "periodNotFound" };
        const isMostRecent = !data.periods.some(
          (candidate) => compareDates(candidate.start, period.start) > 0,
        );
        const restart = engineRestartCleanDays(period, day, change, minimumDays, today, {
          isMostRecent,
        });
        if (!restart.ok) {
          return { ok: false, reason: "restart", restartError: restart.error };
        }
        const saved = engineSavePeriod(data, restart.period, today);
        if (!saved.ok) {
          return { ok: false, reason: "validation", errors: saved.errors };
        }
        return commit(saved.data);
      },
    };
  });
}
