import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ConfirmModal } from "@/components/ConfirmModal";
import { EmptyState } from "@/components/EmptyState";
import { FadeInView } from "@/components/FadeInView";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";
import { exportRecordsAsPdf } from "@/utils/pdfExport";

export default function VehiclesScreen() {
  const { colors } = useTheme();
  const { vehicles, isLoading, fetchVehicles, setDefaultVehicle, deleteVehicle } =
    useVehicleStore();
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    name: string;
    secondsLeft: number;
  } | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearDeleteTimer = () => {
    if (deleteTimerRef.current) {
      clearInterval(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearDeleteTimer();
  }, []);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const confirmDelete = (id: string, name: string) => {
    setConfirmTarget({ id, name });
  };

  const handleConfirmDelete = () => {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);
    clearDeleteTimer();
    setPendingDelete({ id: target.id, name: target.name, secondsLeft: 5 });
    deleteTimerRef.current = setInterval(() => {
      setPendingDelete((prev) => {
        if (!prev) {
          clearDeleteTimer();
          return null;
        }
        if (prev.secondsLeft <= 1) {
          clearDeleteTimer();
          setDeleting(true);
          deleteVehicle(prev.id).finally(() => setDeleting(false));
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

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={fetchVehicles} />}
      >
        {vehicles.length > 0 && (
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 10 }}>
            <Pressable
              onPress={() =>
                exportRecordsAsPdf(
                  "Fuelio — Vehicles",
                  ["Name", "Brand & Model", "Type", "Fuel", "Registration", "Odometer (km)"],
                  vehicles.map((v) => [
                    v.name,
                    `${v.brand} ${v.model}`,
                    v.vehicle_type,
                    v.fuel_type,
                    v.registration_number,
                    v.current_odometer_km,
                  ])
                )
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 6,
              }}
            >
              <Ionicons name="document-text-outline" size={16} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                Download PDF
              </Text>
            </Pressable>
          </View>
        )}
        {vehicles.length === 0 ? (
          <EmptyState
            icon="car-outline"
            title="No vehicles added"
            message="Add your bike, scooter, or car to start tracking fuel and mileage."
          />
        ) : (
          vehicles
            .filter((v) => v.id !== pendingDelete?.id)
            .map((v, idx) => (
            <FadeInView
              key={v.id}
              animation={idx % 2 === 0 ? "slide-left" : "slide-right"}
              delay={Math.min(idx * 70, 350)}
            >
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.name, { color: colors.text }]}>{v.name}</Text>
                    {v.is_default ? (
                      <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                        <Text style={{ color: colors.primary, fontSize: 11, fontWeight: "700" }}>
                          Default
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {revealedIds[v.id]
                      ? `${v.brand} ${v.model} · ${v.vehicle_type} · ${v.fuel_type}`
                      : "** · ** · **"}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {revealedIds[v.id]
                      ? `${v.registration_number} · ${v.current_odometer_km} km`
                      : "** · ** km"}
                  </Text>
                </View>
                <Pressable
                  onPress={() => toggleReveal(v.id)}
                  hitSlop={8}
                  accessibilityLabel={revealedIds[v.id] ? "Hide details" : "Reveal details"}
                  style={{ padding: 6 }}
                >
                  <Ionicons
                    name={revealedIds[v.id] ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={colors.textSecondary}
                  />
                </Pressable>
              </View>
              <View style={[styles.actions, { borderTopColor: colors.border }]}>
                {!v.is_default ? (
                  <Pressable onPress={() => setDefaultVehicle(v.id)} style={styles.actionBtn}>
                    <Ionicons name="star-outline" size={16} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "600" }}>
                      Set Default
                    </Text>
                  </Pressable>
                ) : (
                  <View />
                )}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: "/add-vehicle", params: { editId: v.id } })
                    }
                    style={styles.actionBtn}
                  >
                    <Ionicons name="create-outline" size={16} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "600" }}>
                      Edit
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(v.id, v.name)} style={styles.actionBtn}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "600" }}>
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
            </FadeInView>
          ))
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.push("/add-vehicle")}
        style={[styles.fab, { backgroundColor: colors.primary }]}
      >
        <Ionicons name="add" size={28} color={colors.primaryText} />
      </Pressable>

      <ConfirmModal
        visible={!!confirmTarget}
        title="Delete vehicle"
        message={`Delete "${confirmTarget?.name ?? ""}" and all its fuel entries?`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmTarget(null)}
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
            Deleting "{pendingDelete.name}" in {pendingDelete.secondsLeft}s...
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
                const id = pendingDelete.id;
                clearDeleteTimer();
                setPendingDelete(null);
                setDeleting(true);
                deleteVehicle(id).finally(() => setDeleting(false));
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
  scroll: { padding: 16, paddingBottom: 96 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12 },
  rowTop: { flexDirection: "row", alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: 16, fontWeight: "700" },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  meta: { fontSize: 13, marginTop: 4 },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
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

