import * as SQLite from "expo-sqlite";
import type { FuelEntryCreatePayload, SyncStatus } from "@/types";

export interface LocalPendingEntry extends FuelEntryCreatePayload {
  client_id: string;
  sync_status: SyncStatus;
  created_at: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync("fuelio_local.db").then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS pending_fuel_entries (
          client_id TEXT PRIMARY KEY NOT NULL,
          vehicle_id TEXT NOT NULL,
          refuel_date TEXT NOT NULL,
          odometer_km REAL NOT NULL,
          fuel_quantity REAL NOT NULL,
          total_amount REAL,
          price_per_litre REAL,
          is_full_tank INTEGER NOT NULL DEFAULT 1,
          station_name TEXT,
          notes TEXT,
          ocr_used INTEGER NOT NULL DEFAULT 0,
          sync_status TEXT NOT NULL DEFAULT 'pending',
          created_at TEXT NOT NULL
        );
      `);
      return db;
    });
  }
  return dbPromise;
}

export async function savePendingEntry(entry: LocalPendingEntry): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO pending_fuel_entries (
      client_id, vehicle_id, refuel_date, odometer_km, fuel_quantity,
      total_amount, price_per_litre, is_full_tank, station_name, notes,
      ocr_used, sync_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.client_id,
      entry.vehicle_id,
      entry.refuel_date,
      entry.odometer_km,
      entry.fuel_quantity,
      entry.total_amount ?? null,
      entry.price_per_litre ?? null,
      entry.is_full_tank ? 1 : 0,
      entry.station_name ?? null,
      entry.notes ?? null,
      entry.ocr_used ? 1 : 0,
      entry.sync_status,
      entry.created_at,
    ]
  );
}

export async function getPendingEntries(): Promise<LocalPendingEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<any>(
    `SELECT * FROM pending_fuel_entries WHERE sync_status IN ('pending', 'failed') ORDER BY created_at ASC`
  );
  return rows.map((row) => ({
    client_id: row.client_id,
    vehicle_id: row.vehicle_id,
    refuel_date: row.refuel_date,
    odometer_km: Number(row.odometer_km),
    fuel_quantity: Number(row.fuel_quantity),
    total_amount: row.total_amount !== null ? Number(row.total_amount) : undefined,
    price_per_litre: row.price_per_litre !== null ? Number(row.price_per_litre) : undefined,
    is_full_tank: row.is_full_tank === 1,
    station_name: row.station_name ?? undefined,
    notes: row.notes ?? undefined,
    ocr_used: row.ocr_used === 1,
    sync_status: row.sync_status,
    created_at: row.created_at,
  }));
}

export async function deletePendingEntry(clientId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM pending_fuel_entries WHERE client_id = ?`, [clientId]);
}

export async function markPendingEntryFailed(clientId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE pending_fuel_entries SET sync_status = 'failed' WHERE client_id = ?`,
    [clientId]
  );
}

