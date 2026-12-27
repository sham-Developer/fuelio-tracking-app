export type VehicleType = "Bike" | "Scooter" | "Car" | "Other";
export type FuelType = "Petrol" | "Diesel" | "CNG" | "Electric";
export type MileageStatus = "verified" | "estimated" | "not_available";
export type SyncStatus = "synced" | "pending" | "failed";

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  distance_unit: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Vehicle {
  id: string;
  user_id: string;
  name: string;
  registration_number: string;
  vehicle_type: VehicleType;
  fuel_type: FuelType;
  brand: string;
  model: string;
  current_odometer_km: number;
  purchase_date?: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface VehicleStats {
  vehicle_id: string;
  total_expense: number;
  total_fuel: number;
  total_distance_km: number;
  average_mileage: number | null;
  mileage_unit: string;
  entry_count: number;
  last_refuel_date: string | null;
}

export interface FuelEntry {
  id: string;
  user_id: string;
  vehicle_id: string;
  vehicle_name?: string | null;
  client_id?: string | null;
  refuel_date: string;
  odometer_km: number;
  fuel_quantity: number;
  price_per_litre: number;
  total_amount: number;
  is_full_tank: boolean;
  station_name?: string | null;
  notes?: string | null;
  distance_travelled_km?: number | null;
  mileage?: number | null;
  mileage_unit: string;
  mileage_status: MileageStatus;
  ocr_used: boolean;
  sync_status?: SyncStatus;
  created_at: string;
  updated_at: string;
}

export interface MonthlyTrendPoint {
  month: string;
  label: string;
  expense: number;
  fuel: number;
  avg_mileage: number | null;
}

export interface DashboardData {
  total_expenses: number;
  total_fuel: number;
  distance_travelled_km: number;
  average_mileage: number | null;
  entry_count: number;
  current_month_expense: number;
  current_month_fuel?: number;
  current_month_distance_km?: number;
  current_month_avg_mileage?: number | null;
  current_month_entry_count?: number;
  monthly_trend: MonthlyTrendPoint[];
  recent_entries: FuelEntry[];
}

export interface ReportSummary {
  total_expense: number;
  total_fuel: number;
  total_distance_km: number;
  monthly: Array<{
    month: string;
    label: string;
    expense: number;
    fuel: number;
    distance_km: number;
    entries: number;
  }>;
  yearly: Array<{
    year: number;
    expense: number;
    fuel: number;
    distance_km: number;
    entries: number;
  }>;
  by_vehicle: Array<{
    vehicle_id: string;
    vehicle_name: string;
    expense: number;
    fuel: number;
    distance_km: number;
    entries: number;
    avg_mileage: number | null;
  }>;
  mileage_history: Array<{
    date: string;
    vehicle_name: string;
    mileage: number;
    mileage_status: MileageStatus;
  }>;
}

export interface FuelEntryCreatePayload {
  vehicle_id: string;
  client_id?: string;
  refuel_date: string;
  odometer_km: number;
  fuel_quantity: number;
  total_amount?: number;
  price_per_litre?: number;
  is_full_tank: boolean;
  station_name?: string;
  notes?: string;
  ocr_used?: boolean;
}

