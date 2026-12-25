import { create } from "zustand";
import { vehiclesApi } from "@/services/api";
import type { Vehicle } from "@/types";

interface VehicleState {
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  isLoading: boolean;
  error: string | null;
  fetchVehicles: () => Promise<void>;
  selectVehicle: (id: string | null) => void;
  addVehicle: (payload: Omit<Vehicle, "id" | "user_id" | "created_at" | "updated_at">) => Promise<boolean>;
  updateVehicle: (
    id: string,
    payload: Partial<Omit<Vehicle, "id" | "user_id" | "created_at" | "updated_at">>
  ) => Promise<boolean>;
  setDefaultVehicle: (id: string) => Promise<boolean>;
  deleteVehicle: (id: string) => Promise<boolean>;
}

export const useVehicleStore = create<VehicleState>((set, get) => ({
  vehicles: [],
  selectedVehicleId: null,
  isLoading: false,
  error: null,

  fetchVehicles: async () => {
    set({ isLoading: true, error: null });
    try {
      const vehicles = await vehiclesApi.list();
      set({ vehicles, isLoading: false });
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Could not load vehicles.", isLoading: false });
    }
  },

  selectVehicle: (id) => set({ selectedVehicleId: id }),

  addVehicle: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      await vehiclesApi.create(payload);
      await get().fetchVehicles();
      return true;
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Could not add vehicle.", isLoading: false });
      return false;
    }
  },

  updateVehicle: async (id, payload) => {
    set({ isLoading: true, error: null });
    try {
      await vehiclesApi.update(id, payload);
      await get().fetchVehicles();
      return true;
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Could not update vehicle.", isLoading: false });
      return false;
    }
  },

  setDefaultVehicle: async (id) => {
    try {
      await vehiclesApi.setDefault(id);
      await get().fetchVehicles();
      return true;
    } catch {
      return false;
    }
  },

  deleteVehicle: async (id) => {
    try {
      await vehiclesApi.remove(id);
      await get().fetchVehicles();
      return true;
    } catch {
      return false;
    }
  },
}));

