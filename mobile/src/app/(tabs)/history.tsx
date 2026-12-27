import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { EmptyState } from "@/components/EmptyState";
import { FadeInView } from "@/components/FadeInView";
import { Skeleton } from "@/components/Skeleton";
import { useAuthStore } from "@/store/authStore";
import { useFuelStore } from "@/store/fuelStore";
import { useTheme } from "@/theme";
import { exportRecordsAsPdf } from "@/utils/pdfExport";

const PAGE_SIZE = 15;

export default function HistoryScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const { entries, isLoading, fetchEntries, deleteEntry } = useFuelStore();
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const currencySymbol = user?.currency === "USD" ? "$" : "₹";

  const load = useCallback(() => {
    fetchEntries({ sort });
  }, [fetchEntries, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const performDelete = async (id: string) => {
    setDeletingId(id);
    await deleteEntry(id);
    setDeletingId(null);
    setSelectedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const confirmDelete = (id: string) => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm("Remove this refuelling record?")) {
        performDelete(id);
      }
      return;
    }
    Alert.alert("Delete entry", "Remove this refuelling record?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => performDelete(id) },
    ]);
  };

  const selectedList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleBulkDelete = async () => {
    if (selectedList.length === 0) return;
    const ok =
      Platform.OS === "web"
        ? typeof window !== "undefined" &&
          window.confirm(`Delete ${selectedList.length} selected records?`)
        : true;
    if (!ok) return;

    for (const id of selectedList) {
      await performDelete(id);
    }
  };

  const handleExportPdf = () => {
    exportRecordsAsPdf(
      "Fuelio — Fuel Expenses",
      ["Date", "Vehicle", "Odometer (km)", "Litres", "Amount", "Notes"],
      sortedEntries.map((e) => [
        new Date(e.refuel_date).toLocaleDateString(),
        e.vehicle_name || "Vehicle",
        e.odometer_km,
        e.fuel_quantity,
        `${currencySymbol}${e.total_amount.toFixed(2)}`,
        e.notes || "",
      ])
    );
  };

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      const ta = new Date(a.refuel_date).getTime();
      const tb = new Date(b.refuel_date).getTime();
      return sort === "newest" ? tb - ta : ta - tb;
    });
  }, [entries, sort]);

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={load} />}
    >
      <View style={styles.toolbar}>
        <Text style={[styles.count, { color: colors.textSecondary }]}>
          {sortedEntries.length} records
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {selectedList.length > 0 && (
            <Pressable
              onPress={handleBulkDelete}
              style={[
                styles.sortBtn,
                { backgroundColor: colors.surface, borderColor: colors.danger },
              ]}
            >
              <Ionicons name="trash-outline" size={15} color={colors.danger} />
              <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "700" }}>
                Delete ({selectedList.length})
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={handleExportPdf}
            style={[
              styles.sortBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="document-text-outline" size={16} color={colors.text} />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
              PDF
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/import-entries")}
            style={[
              styles.sortBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="cloud-upload-outline" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}>
              Import
            </Text>
          </Pressable>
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
      </View>

      {isLoading && sortedEntries.length === 0 ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardRow}>
                <Skeleton width={130} height={16} />
                <Skeleton width={64} height={18} />
              </View>
              <Skeleton width="75%" height={13} style={{ marginTop: 10 }} />
            </View>
          ))}
        </View>
      ) : sortedEntries.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title="No history yet"
          message="Your completed refuelling entries will appear here."
        />
      ) : (
        sortedEntries.slice(0, visibleCount).map((item, idx) => {
          const anims = ["slide-left", "slide-right", "zoom-in", "fade-up"] as const;
          const isChecked = !!selectedIds[item.id];
          const isDeleting = deletingId === item.id;
          return (
          <FadeInView
            key={item.id}
            animation={anims[idx % anims.length]}
            delay={Math.min(idx * 55, 330)}
          >
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: isChecked ? colors.primary : colors.border,
                },
              ]}
            >
            <View style={styles.cardRow}>
              <Pressable
                onPress={() => toggleSelect(item.id)}
                hitSlop={8}
                style={{ marginRight: 10 }}
              >
                <Ionicons
                  name={isChecked ? "checkbox" : "square-outline"}
                  size={20}
                  color={isChecked ? colors.primary : colors.textSecondary}
                />
              </Pressable>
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
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: "/add-entry", params: { editId: item.id } })
                    }
                    hitSlop={8}
                  >
                    <Ionicons name="create-outline" size={18} color={colors.primary} />
                  </Pressable>
                  {isDeleting ? (
                    <ActivityIndicator size="small" color={colors.danger} />
                  ) : (
                    <Pressable onPress={() => confirmDelete(item.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          </View>
          </FadeInView>
          );
        })
      )}
      {visibleCount < sortedEntries.length && (
        <Pressable
          onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
          style={[
            styles.sortBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              alignSelf: "center",
              marginTop: 8,
              paddingHorizontal: 20,
              paddingVertical: 10,
            },
          ]}
        >
          <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}>
            Load more ({sortedEntries.length - visibleCount} remaining)
          </Text>
        </Pressable>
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

