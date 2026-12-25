import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { EmptyState } from "@/components/EmptyState";
import { useAuthStore } from "@/store/authStore";
import { useFuelStore } from "@/store/fuelStore";
import { useTheme } from "@/theme";

export default function HistoryScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const { entries, isLoading, fetchEntries, deleteEntry } = useFuelStore();
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const currencySymbol = user?.currency === "USD" ? "$" : "₹";

  const load = useCallback(() => {
    fetchEntries({ sort });
  }, [fetchEntries, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = (id: string) => {
    Alert.alert("Delete entry", "Remove this refuelling record?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteEntry(id) },
    ]);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} />}
    >
      <View style={styles.toolbar}>
        <Text style={[styles.count, { color: colors.textSecondary }]}>
          {entries.length} records
        </Text>
        <Pressable
          onPress={() => setSort((s) => (s === "newest" ? "oldest" : "newest"))}
          style={[
            styles.sortBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="swap-vertical-outline" size={16} color={colors.text} />
          <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
            {sort === "newest" ? "Newest" : "Oldest"}
          </Text>
        </Pressable>
      </View>

      {entries.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title="No history yet"
          message="Your completed refuelling entries will appear here."
        />
      ) : (
        entries.map((item) => (
          <View
            key={item.id}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {item.vehicle_name || "Vehicle"} · {item.odometer_km} km
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>
                  {new Date(item.refuel_date).toLocaleDateString()} · {item.fuel_quantity} L @{" "}
                  {currencySymbol}
                  {item.price_per_litre.toFixed(2)}
                </Text>
                {item.mileage ? (
                  <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600", marginTop: 4 }}>
                    {item.mileage} {item.mileage_unit} ({item.mileage_status})
                  </Text>
                ) : null}
              </View>
              <View style={{ alignItems: "flex-end", gap: 8 }}>
                <Text style={[styles.amount, { color: colors.text }]}>
                  {currencySymbol}
                  {item.total_amount.toFixed(0)}
                </Text>
                <Pressable onPress={() => confirmDelete(item.id)}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16 },
  toolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  count: { fontSize: 13, fontWeight: "600" },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  cardRow: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 14, fontWeight: "700" },
  sub: { fontSize: 12, marginTop: 3 },
  amount: { fontSize: 15, fontWeight: "800" },
});

