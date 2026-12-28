import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ConfirmModal } from "@/components/ConfirmModal";
import { EmptyState } from "@/components/EmptyState";
import { FadeInView } from "@/components/FadeInView";
import { Skeleton } from "@/components/Skeleton";
import { useAuthStore } from "@/store/authStore";
import { useFuelStore } from "@/store/fuelStore";
import { useTheme } from "@/theme";
import { fuelApi } from "@/services/api";
import { exportRecordsAsPdf } from "@/utils/pdfExport";

const PAGE_SIZE = 15;

export default function HistoryScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const { entries, totalEntries, isLoading, fetchEntries, deleteEntry, fetchDashboard, fetchReport } = useFuelStore();
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [confirmState, setConfirmState] = useState<{
    visible: boolean;
    mode: "single" | "bulk";
    targetId?: string;
  }>({ visible: false, mode: "single" });
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    ids: string[];
    secondsLeft: number;
  } | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currencySymbol = user?.currency === "USD" ? "$" : "₹";

  const load = useCallback(() => {
    fetchEntries({ sort });
  }, [fetchEntries, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const performDelete = async (id: string) => {
    setDeletingId(id);
    await deleteEntry(id);
    setDeletingId(null);
    setSelectedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    await Promise.all([fetchDashboard(), fetchReport()]);
  };

  const confirmDelete = (id: string) => {
    setConfirmState({ visible: true, mode: "single", targetId: id });
  };

  const selectedList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSelectPage = () => {
    const pageItems = sortedEntries.slice(0, visibleCount);
    const allSelected = pageItems.length > 0 && pageItems.every((i) => selectedIds[i.id]);
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const item of pageItems) {
        if (allSelected) delete next[item.id];
        else next[item.id] = true;
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    const allSelected =
      sortedEntries.length > 0 && sortedEntries.every((i) => selectedIds[i.id]);
    if (allSelected) {
      setSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const item of sortedEntries) next[item.id] = true;
      setSelectedIds(next);
    }
  };

  const handleBulkDelete = () => {
    if (selectedList.length === 0) return;
    setConfirmState({ visible: true, mode: "bulk" });
  };

  const clearDeleteTimer = () => {
    if (deleteTimerRef.current) {
      clearInterval(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearDeleteTimer();
  }, []);

  const executePendingDelete = async (ids: string[]) => {
    if (ids.length === 1) {
      setDeletingId(ids[0]);
      await deleteEntry(ids[0]);
      setDeletingId(null);
    } else if (ids.length > 1) {
      setBulkDeleting(true);
      try {
        await fuelApi.batchDelete(ids);
        await load();
      } catch {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.alert("Batch delete failed. Make sure the backend is running with the latest code.");
        } else {
          Alert.alert("Error", "Batch delete failed. Make sure the backend is running.");
        }
      } finally {
        setBulkDeleting(false);
      }
    }
    await Promise.all([fetchDashboard(), fetchReport()]);
  };

  const startDeleteCountdown = (ids: string[]) => {
    clearDeleteTimer();
    setPendingDelete({ ids, secondsLeft: 5 });
    deleteTimerRef.current = setInterval(() => {
      setPendingDelete((prev) => {
        if (!prev) {
          clearDeleteTimer();
          return null;
        }
        if (prev.secondsLeft <= 1) {
          clearDeleteTimer();
          executePendingDelete(prev.ids);
          return null;
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
  };

  const cancelPendingDelete = () => {
    clearDeleteTimer();
    setPendingDelete(null);
  };

  const handleConfirmModal = () => {
    if (confirmState.mode === "single" && confirmState.targetId) {
      startDeleteCountdown([confirmState.targetId]);
    } else if (confirmState.mode === "bulk" && selectedList.length > 0) {
      const ids = [...selectedList];
      setSelectedIds({});
      startDeleteCountdown(ids);
    }
    setConfirmState({ visible: false, mode: "single" });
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
    const hiddenSet = new Set(pendingDelete?.ids ?? []);
    return [...entries]
      .filter((e) => !hiddenSet.has(e.id))
      .sort((a, b) => {
        const ta = new Date(a.refuel_date).getTime();
        const tb = new Date(b.refuel_date).getTime();
        return sort === "newest" ? tb - ta : ta - tb;
      });
  }, [entries, sort, pendingDelete]);

  const onManualRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        style={[styles.root, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onManualRefresh} />}
      >
      <View style={styles.toolbar}>
        <Text style={[styles.count, { color: colors.textSecondary, marginRight: 8 }]}>
          {totalEntries || sortedEntries.length} records
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexDirection: "row", gap: 8, alignItems: "center" }}
        >
          {sortedEntries.length > 0 && (
            <>
              <Pressable
                onPress={toggleSelectPage}
                style={[
                  styles.sortBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
                  Select Page
                </Text>
              </Pressable>
              <Pressable
                onPress={toggleSelectAll}
                style={[
                  styles.sortBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
                  Select All
                </Text>
              </Pressable>
            </>
          )}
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
        </ScrollView>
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
          const anim = idx % 2 === 0 ? "slide-left" : "slide-right";
          const isChecked = !!selectedIds[item.id];
          const isDeleting = deletingId === item.id;
          return (
          <FadeInView
            key={item.id}
            animation={anim}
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
                  {new Date(item.refuel_date).toLocaleDateString([], {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  · {item.fuel_quantity} L
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>
                  {item.odometer_km} km · {currencySymbol}
                  {item.price_per_litre.toFixed(2)}/L
                </Text>
                {item.mileage ? (
                  <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600", marginTop: 4 }}>
                    {item.mileage} {item.mileage_unit} ({item.mileage_status})
                  </Text>
                ) : null}
                {item.updated_at && item.updated_at !== item.created_at ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 3 }}>
                    Edited: {new Date(item.updated_at).toLocaleString()}
                  </Text>
                ) : null}
              </View>
              <FadeInView
                animation="zoom-in"
                delay={Math.min(idx * 55 + 110, 420)}
                style={{ alignItems: "flex-end", gap: 8 }}
              >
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
              </FadeInView>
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
      <ConfirmModal
        visible={confirmState.visible}
        title={confirmState.mode === "bulk" ? "Delete selected" : "Delete entry"}
        message={
          confirmState.mode === "bulk"
            ? `Are you sure you want to delete ${selectedList.length} selected records?`
            : "Are you sure you want to remove this refuelling record?"
        }
        loading={bulkDeleting || deletingId !== null}
        onConfirm={handleConfirmModal}
        onCancel={() => setConfirmState({ visible: false, mode: "single" })}
      />
      {pendingDelete && (
        <View
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: 16,
            backgroundColor: "#133A31",
            borderRadius: 14,
            paddingHorizontal: 16,
            paddingVertical: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            zIndex: 50,
            elevation: 6,
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>
            Deleting {pendingDelete.ids.length}{" "}
            {pendingDelete.ids.length === 1 ? "record" : "records"} in{" "}
            {pendingDelete.secondsLeft}s...
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              onPress={cancelPendingDelete}
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: "#133A31", fontSize: 12, fontWeight: "700" }}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const ids = pendingDelete.ids;
                clearDeleteTimer();
                setPendingDelete(null);
                executePendingDelete(ids);
              }}
              style={{
                backgroundColor: "#DC2626",
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "700" }}>
                Delete now
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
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

