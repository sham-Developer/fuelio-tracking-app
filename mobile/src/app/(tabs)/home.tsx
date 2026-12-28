import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MiniBarChart } from "@/components/MiniBarChart";
import { RevealView } from "@/components/RevealView";
import { StatCard } from "@/components/StatCard";
import { EmptyState } from "@/components/EmptyState";
import { useAuthStore } from "@/store/authStore";
import { useFuelStore } from "@/store/fuelStore";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";

export default function HomeScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const {
    dashboard,
    pendingEntries,
    isLoading,
    isSyncing,
    fetchDashboard,
    fetchPending,
    syncPendingEntries,
    removePendingEntry,
  } = useFuelStore();
  const { vehicles, selectedVehicleId, fetchVehicles, selectVehicle } = useVehicleStore();
  const [refreshing, setRefreshing] = useState(false);
  const [showPendingList, setShowPendingList] = useState(false);

  const onManualRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const currencySymbol = user?.currency === "USD" ? "$" : "₹";

  const loadAll = useCallback(async () => {
    await Promise.all([
      fetchVehicles(),
      fetchPending(),
      fetchDashboard(selectedVehicleId ? { vehicle_id: selectedVehicleId } : undefined),
    ]);
  }, [fetchVehicles, fetchPending, fetchDashboard, selectedVehicleId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const handleSync = async () => {
    await syncPendingEntries();
    await loadAll();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onManualRefresh} />}
      >
        <Text style={[styles.greeting, { color: colors.textSecondary }]}>
          Hello, {user?.name || "Driver"}
        </Text>
        <Text style={[styles.heading, { color: colors.text }]}>Fuel Overview</Text>

        {pendingEntries.length > 0 ? (
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.warning,
              borderWidth: 1,
              borderRadius: 12,
              marginBottom: 14,
              overflow: "hidden",
            }}
          >
            <View
              style={[
                styles.syncBanner,
                { borderWidth: 0, marginBottom: 0 },
              ]}
            >
              <Ionicons name="cloud-upload-outline" size={18} color={colors.warning} />
              <Text style={{ color: colors.text, flex: 1, fontSize: 13 }}>
                {pendingEntries.length} offline entr{pendingEntries.length === 1 ? "y" : "ies"} waiting to sync
              </Text>
              <Pressable
                onPress={() => setShowPendingList((v) => !v)}
                hitSlop={6}
                style={{ marginRight: 10 }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "600", fontSize: 12 }}>
                  {showPendingList ? "Hide" : "View"}
                </Text>
              </Pressable>
              <Pressable onPress={handleSync} hitSlop={6}>
                <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>
                  {isSyncing ? "Syncing..." : "Sync now"}
                </Text>
              </Pressable>
            </View>
            {showPendingList && (
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, padding: 10, gap: 8 }}>
                {pendingEntries.map((p) => (
                  <View
                    key={p.client_id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>
                        {new Date(p.refuel_date).toLocaleDateString("en-GB")} · {p.fuel_quantity} L
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                        {p.odometer_km} km · {currencySymbol}
                        {(p.total_amount ?? 0).toFixed(0)} ({p.sync_status})
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => removePendingEntry(p.client_id)}
                      hitSlop={8}
                      style={{ padding: 4 }}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : null}

        {vehicles.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
            <Pressable
              onPress={() => selectVehicle(null)}
              style={[
                styles.chip,
                {
                  backgroundColor: !selectedVehicleId ? colors.primary : colors.surface,
                  borderColor: !selectedVehicleId ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color: !selectedVehicleId ? colors.primaryText : colors.text,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                All Vehicles
              </Text>
            </Pressable>
            {vehicles.map((v) => {
              const active = selectedVehicleId === v.id;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => selectVehicle(v.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.primaryText : colors.text,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  >
                    {v.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={{ marginBottom: 4 }}>
          <View style={styles.gridRow}>
            <RevealView animation="slide-right" delay={40} style={{ flex: 1 }}>
              <StatCard
                icon="wallet-outline"
                label="Spent this month"
                value={`${currencySymbol}${(dashboard?.current_month_expense ?? 0).toFixed(0)}`}
              />
            </RevealView>
            <RevealView animation="slide-left" delay={80} style={{ flex: 1 }}>
              <StatCard
                icon="water-outline"
                label="Fuel this month"
                value={`${(dashboard?.current_month_fuel ?? 0).toFixed(1)} L`}
              />
            </RevealView>
          </View>
          <View style={styles.gridRow}>
            <RevealView animation="slide-right" delay={120} style={{ flex: 1 }}>
              <StatCard
                icon="speedometer-outline"
                label="Avg mileage"
                value={
                  dashboard?.current_month_avg_mileage
                    ? `${dashboard.current_month_avg_mileage} km/L`
                    : "—"
                }
              />
            </RevealView>
            <RevealView animation="slide-left" delay={160} style={{ flex: 1 }}>
              <StatCard
                icon="navigate-outline"
                label="Distance"
                value={`${(dashboard?.current_month_distance_km ?? 0).toFixed(0)} km`}
                subtitle={`${dashboard?.current_month_entry_count ?? 0} entries`}
              />
            </RevealView>
          </View>
        </View>

        <RevealView delay={140}>
          <MiniBarChart
            title="Monthly Expense Trend"
            valuePrefix={currencySymbol}
            data={(dashboard?.monthly_trend ?? []).map((m) => ({
              label: m.label,
              value: m.expense,
            }))}
          />
        </RevealView>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Refuels</Text>
        {(dashboard?.recent_entries ?? []).length === 0 ? (
          <EmptyState
            icon="water-outline"
            title="No fuel entries yet"
            message="Tap the + button below to log your first refuel and scan your odometer."
          />
        ) : (
          (dashboard?.recent_entries ?? []).map((entry) => (
            <View
              key={entry.id}
              style={[
                styles.entryRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.entryTitle, { color: colors.text }]}>
                  {entry.vehicle_name || "Vehicle"} · {entry.fuel_quantity} L
                </Text>
                <Text style={[styles.entrySub, { color: colors.textSecondary }]}>
                  {new Date(entry.refuel_date).toLocaleDateString("en-GB")} · {entry.odometer_km} km
                  {entry.mileage ? ` · ${entry.mileage} ${entry.mileage_unit}` : ""}
                </Text>
              </View>
              <Text style={[styles.entryAmount, { color: colors.text }]}>
                {currencySymbol}
                {entry.total_amount.toFixed(0)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 96 },
  greeting: { fontSize: 13, fontWeight: "600" },
  heading: { fontSize: 24, fontWeight: "800", marginBottom: 14 },
  syncBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  filterRow: { marginBottom: 14 },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
  },
  gridRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginTop: 20, marginBottom: 10 },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  entryTitle: { fontSize: 14, fontWeight: "700" },
  entrySub: { fontSize: 12, marginTop: 3 },
  entryAmount: { fontSize: 15, fontWeight: "800" },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
});

