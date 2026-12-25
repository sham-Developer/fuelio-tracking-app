import React, { useEffect } from "react";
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
import { EmptyState } from "@/components/EmptyState";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";

export default function VehiclesScreen() {
  const { colors } = useTheme();
  const { vehicles, isLoading, fetchVehicles, setDefaultVehicle, deleteVehicle } =
    useVehicleStore();

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const confirmDelete = (id: string, name: string) => {
    Alert.alert("Delete vehicle", `Delete "${name}" and all its fuel entries?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteVehicle(id) },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={fetchVehicles} />}
      >
        {vehicles.length === 0 ? (
          <EmptyState
            icon="car-outline"
            title="No vehicles added"
            message="Add your bike, scooter, or car to start tracking fuel and mileage."
          />
        ) : (
          vehicles.map((v) => (
            <View
              key={v.id}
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
                    {v.brand} {v.model} · {v.vehicle_type} · {v.fuel_type}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {v.registration_number} · {v.current_odometer_km} km
                  </Text>
                </View>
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
                <Pressable onPress={() => confirmDelete(v.id, v.name)} style={styles.actionBtn}>
                  <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "600" }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.push("/add-vehicle")}
        style={[styles.fab, { backgroundColor: colors.primary }]}
      >
        <Ionicons name="add" size={28} color={colors.primaryText} />
      </Pressable>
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

