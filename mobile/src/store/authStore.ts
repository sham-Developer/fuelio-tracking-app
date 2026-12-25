import { create } from "zustand";
import { authApi } from "@/services/api";
import {
  deleteToken,
  deleteUserJson,
  getToken,
  getUserJson,
  saveToken,
  saveUserJson,
} from "@/services/storage";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  token: string | null;
  isHydrated: boolean;
  isLoading: boolean;
  error: string | null;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string, currency?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (payload: Partial<Pick<User, "name" | "currency" | "distance_unit">>) => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isHydrated: false,
  isLoading: false,
  error: null,

  hydrate: async () => {
    try {
      const [token, userJson] = await Promise.all([getToken(), getUserJson()]);
      if (token) {
        const cachedUser = userJson ? (JSON.parse(userJson) as User) : null;
        set({ token, user: cachedUser, isHydrated: true });
        // Refresh profile in background if online
        authApi
          .me()
          .then((fresh) => {
            saveUserJson(JSON.stringify(fresh));
            set({ user: fresh });
          })
          .catch(() => {
            // Keep cached session while offline
          });
      } else {
        set({ token: null, user: null, isHydrated: true });
      }
    } catch {
      set({ token: null, user: null, isHydrated: true });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authApi.login({ email, password });
      await Promise.all([saveToken(res.access_token), saveUserJson(JSON.stringify(res.user))]);
      set({ token: res.access_token, user: res.user, isLoading: false });
      return true;
    } catch (err: any) {
      const message = err?.response?.data?.detail || "Login failed. Check your credentials.";
      set({ error: message, isLoading: false });
      return false;
    }
  },

  register: async (name, email, password, currency = "INR") => {
    set({ isLoading: true, error: null });
    try {
      const res = await authApi.register({ name, email, password, currency });
      await Promise.all([saveToken(res.access_token), saveUserJson(JSON.stringify(res.user))]);
      set({ token: res.access_token, user: res.user, isLoading: false });
      return true;
    } catch (err: any) {
      const message = err?.response?.data?.detail || "Registration failed.";
      set({ error: message, isLoading: false });
      return false;
    }
  },

  logout: async () => {
    await Promise.all([deleteToken(), deleteUserJson()]);
    set({ token: null, user: null, error: null });
  },

  updateProfile: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await authApi.updateMe(payload);
      await saveUserJson(JSON.stringify(updated));
      set({ user: updated, isLoading: false });
      return true;
    } catch (err: any) {
      set({ error: err?.response?.data?.detail || "Failed to update profile.", isLoading: false });
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));

