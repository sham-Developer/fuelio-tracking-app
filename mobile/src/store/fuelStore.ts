import { create } from "zustand";
import { dashboardApi, fuelApi, reportsApi } from "@/services/api";
import {
  deletePendingEntry,
  getPendingEntries,
  markPendingEntryFailed,
  savePendingEntry,
  type LocalPendingEntry,
} from "@/services/sqlite";
import type { DashboardData, FuelEntry, FuelEntryCreatePayload, ReportSummary } from "@/types";

interface FuelState {
  entries: FuelEntry[];
  totalEntries: number;
  pendingEntries: LocalPendingEntry[];
  dashboard: DashboardData | null;
  report: ReportSummary | null;
  isLoading: boolean;
  isSyncing: boolean;
  error: string | null;
  fetchEntries: (params?: { vehicle_id?: string; sort?: "newest" | "oldest" }) => Promise<void>;
  fetchPending: () => Promise<void>;
  fetchDashboard: (params?: { vehicle_id?: string }) => Promise<void>;
  fetchReport: (params?: { year?: number; vehicle_id?: string }) => Promise<void>;
  createEntry: (payload: FuelEntryCreatePayload) => Promise<{ savedOffline: boolean; ok: boolean }>;
  deleteEntry: (id: string) => Promise<boolean>;
  removePendingEntry: (clientId: string) => Promise<void>;
  syncPendingEntries: () => Promise<number>;
}

function generateClientId(): string {
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const useFuelStore = create<FuelState>((set, get) => ({
  entries: [],
  totalEntries: 0,
  pendingEntries: [],
  dashboard: null,
  report: null,
  isLoading: false,
  isSyncing: false,
  error: null,

  fetchEntries: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const res = await fuelApi.list({ ...params, page: 1, page_size: 100 });
      set({ entries: res.items, totalEntries: res.total, isLoading: false });
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Could not load fuel history.", isLoading: false });
    }
  },

  fetchPending: async () => {
    try {
      const pending = await getPendingEntries();
      set({ pendingEntries: pending });
    } catch {
      // Ignore SQLite init error on unsupported web runtime
    }
  },

  fetchDashboard: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const dashboard = await dashboardApi.get(params);
      set({ dashboard, isLoading: false });
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Could not load dashboard.", isLoading: false });
    }
  },

  fetchReport: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const report = await reportsApi.summary(params);
      set({ report, isLoading: false });
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Could not load reports.", isLoading: false });
    }
  },

  createEntry: async (payload) => {
    const clientId = payload.client_id || generateClientId();
    const enrichedPayload: FuelEntryCreatePayload = { ...payload, client_id: clientId };

    const optimisticEntry: FuelEntry = {
      id: clientId,
      user_id: "",
      vehicle_id: payload.vehicle_id,
      client_id: clientId,
      refuel_date: payload.refuel_date,
      odometer_km: payload.odometer_km,
      fuel_quantity: payload.fuel_quantity,
      total_amount: payload.total_amount ?? 0,
      price_per_litre:
        payload.price_per_litre ??
        (payload.total_amount && payload.fuel_quantity > 0
          ? Number((payload.total_amount / payload.fuel_quantity).toFixed(2))
          : 0),
      is_full_tank: payload.is_full_tank ?? true,
      station_name: payload.station_name,
      notes: payload.notes,
      ocr_used: payload.ocr_used ?? false,
      mileage: null,
      mileage_unit: "km/l",
      mileage_status: "not_available",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const prev = get().entries;
    const prevTotal = get().totalEntries;
    set({ entries: [optimisticEntry, ...prev], totalEntries: prevTotal + 1 });

    try {
      const saved = await fuelApi.create(enrichedPayload);
      set({
        entries: get().entries.map((e) => (e.id === clientId ? saved : e)),
      });
      return { ok: true, savedOffline: false };
    } catch (err: any) {
      // Save locally in SQLite if network is unavailable
      if (!err?.response) {
        set({ entries: prev, totalEntries: prevTotal });
        const localEntry: LocalPendingEntry = {
          ...enrichedPayload,
          client_id: clientId,
          sync_status: "pending",
          created_at: new Date().toISOString(),
        };
        await savePendingEntry(localEntry);
        await get().fetchPending();
        return { ok: true, savedOffline: true };
      }
      set({
        entries: prev,
        totalEntries: prevTotal,
        error: err?.response?.data?.detail || "Failed to save fuel entry.",
      });
      return { ok: false, savedOffline: false };
    }
  },

  deleteEntry: async (id) => {
    const prev = get().entries;
    const prevTotal = get().totalEntries;
    set({
      entries: prev.filter((e) => e.id !== id),
      totalEntries: Math.max(0, prevTotal - 1),
    });
    try {
      await fuelApi.remove(id);
      return true;
    } catch {
      set({ entries: prev, totalEntries: prevTotal });
      return false;
    }
  },

  removePendingEntry: async (clientId) => {
    await deletePendingEntry(clientId);
    await get().fetchPending();
  },

  syncPendingEntries: async () => {
    const pending = await getPendingEntries();
    if (pending.length === 0) return 0;

    set({ isSyncing: true });
    let syncedCount = 0;
    try {
      const res = await fuelApi.sync(
        pending.map((p) => ({
          vehicle_id: p.vehicle_id,
          client_id: p.client_id,
          refuel_date: p.refuel_date,
          odometer_km: p.odometer_km,
          fuel_quantity: p.fuel_quantity,
          total_amount: p.total_amount,
          price_per_litre: p.price_per_litre,
          is_full_tank: p.is_full_tank,
          station_name: p.station_name,
          notes: p.notes,
          ocr_used: p.ocr_used,
        }))
      );

      const errorClientIds = new Set(
        res.errors.map((errMsg) => errMsg.split(":")[0]?.trim()).filter(Boolean)
      );

      for (const p of pending) {
        if (!errorClientIds.has(p.client_id)) {
          await deletePendingEntry(p.client_id);
          syncedCount += 1;
        }
      }
      for (const errMsg of res.errors) {
        const clientId = errMsg.split(":")[0];
        if (clientId && clientId !== "unknown") {
          await markPendingEntryFailed(clientId);
        }
      }
      await get().fetchPending();
      await get().fetchEntries();
    } finally {
      set({ isSyncing: false });
    }
    return syncedCount;
  },
}));

