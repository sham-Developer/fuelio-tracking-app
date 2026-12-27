import axios from "axios";
import { getToken } from "@/services/storage";
import type {
  AuthResponse,
  DashboardData,
  FuelEntry,
  FuelEntryCreatePayload,
  ReportSummary,
  User,
  Vehicle,
  VehicleStats,
} from "@/types";

const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:8000/api/v1";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  register: (payload: { name: string; email: string; password: string; currency?: string }) =>
    apiClient.post<AuthResponse>("/auth/register", payload).then((r) => r.data),
  login: (payload: { email: string; password: string }) =>
    apiClient.post<AuthResponse>("/auth/login", payload).then((r) => r.data),
  me: () => apiClient.get<User>("/users/me").then((r) => r.data),
  updateMe: (payload: Partial<Pick<User, "name" | "currency" | "distance_unit">>) =>
    apiClient.put<User>("/users/me", payload).then((r) => r.data),
};

export const vehiclesApi = {
  list: () => apiClient.get<Vehicle[]>("/vehicles").then((r) => r.data),
  create: (payload: Omit<Vehicle, "id" | "user_id" | "created_at" | "updated_at">) =>
    apiClient.post<Vehicle>("/vehicles", payload).then((r) => r.data),
  update: (id: string, payload: Partial<Omit<Vehicle, "id" | "user_id" | "created_at" | "updated_at">>) =>
    apiClient.put<Vehicle>(`/vehicles/${id}`, payload).then((r) => r.data),
  setDefault: (id: string) =>
    apiClient.post<Vehicle>(`/vehicles/${id}/default`).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/vehicles/${id}`),
  stats: (id: string) =>
    apiClient.get<VehicleStats>(`/vehicles/${id}/stats`).then((r) => r.data),
};

export const fuelApi = {
  list: (params?: {
    vehicle_id?: string;
    start_date?: string;
    end_date?: string;
    sort?: "newest" | "oldest";
    page?: number;
    page_size?: number;
  }) =>
    apiClient
      .get<{
        items: FuelEntry[];
        total: number;
        page: number;
        page_size: number;
        total_pages: number;
      }>("/fuel-entries", { params })
      .then((r) => r.data),
  create: (payload: FuelEntryCreatePayload) =>
    apiClient.post<FuelEntry>("/fuel-entries", payload).then((r) => r.data),
  update: (id: string, payload: Partial<FuelEntryCreatePayload>) =>
    apiClient.put<FuelEntry>(`/fuel-entries/${id}`, payload).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/fuel-entries/${id}`),
  batchCreate: (entries: FuelEntryCreatePayload[]) =>
    apiClient
      .post<{ synced: FuelEntry[]; skipped_duplicates: number; errors: string[] }>(
        "/fuel-entries/batch",
        { entries }
      )
      .then((r) => r.data),
  batchDelete: (ids: string[]) =>
    apiClient
      .post<{ deleted_count: number }>("/fuel-entries/batch-delete", { ids })
      .then((r) => r.data),
  sync: (entries: FuelEntryCreatePayload[]) =>
    apiClient
      .post<{ synced: FuelEntry[]; skipped_duplicates: number; errors: string[] }>(
        "/fuel-entries/sync",
        { entries }
      )
      .then((r) => r.data),
};

export const dashboardApi = {
  get: (params?: { vehicle_id?: string; start_date?: string; end_date?: string }) =>
    apiClient.get<DashboardData>("/dashboard", { params }).then((r) => r.data),
};

export const reportsApi = {
  summary: (params?: { year?: number; vehicle_id?: string }) =>
    apiClient.get<ReportSummary>("/reports/summary", { params }).then((r) => r.data),
};

