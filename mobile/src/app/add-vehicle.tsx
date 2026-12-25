import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";
import type { FuelType, VehicleType } from "@/types";

const VEHICLE_TYPES: VehicleType[] = ["Bike", "Scooter", "Car", "Other"];
const FUEL_TYPES: FuelType[] = ["Petrol", "Diesel", "CNG", "Electric"];

export default function AddVehicleScreen() {
  const { colors } = useTheme();
  const { addVehicle, isLoading } = useVehicleStore();

  const [name, setName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [odometer, setOdometer] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("Bike");
  const [fuelType, setFuelType] = useState<FuelType>("Petrol");
  const [isDefault, setIsDefault] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || !registrationNumber.trim() || !brand.trim() || !model.trim()) {
      Alert.alert("Missing fields", "Please fill in all required vehicle details.");
      return;
    }
    const odoVal = Number(odometer || "0");
    if (!Number.isFinite(odoVal) || odoVal < 0) {
      Alert.alert("Invalid odometer", "Please enter a valid odometer reading.");
      return;
    }

    const ok = await addVehicle({
      name: name.trim(),
      registration_number: registrationNumber.trim(),
      brand: brand.trim(),
      model: model.trim(),
      vehicle_type: vehicleType,
      fuel_type: fuelType,
      current_odometer_km: odoVal,
      is_default: isDefault,
    });
    if (ok) {
      router.back();
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.label, { color: colors.text }]}>Vehicle Name *</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="e.g. Daily Commuter"
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
      />

      <Text style={[styles.label, { color: colors.text }]}>Registration Number *</Text>
      <TextInput
        value={registrationNumber}
        onChangeText={setRegistrationNumber}
        placeholder="e.g. MH12AB1234"
        autoCapitalize="characters"
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
      />

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>Brand *</Text>
          <TextInput
            value={brand}
            onChangeText={setBrand}
            placeholder="Honda"
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>Model *</Text>
          <TextInput
            value={model}
            onChangeText={setModel}
            placeholder="Activa 6G"
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          />
        </View>
      </View>

      <Text style={[styles.label, { color: colors.text }]}>Current Odometer (km)</Text>
      <TextInput
        value={odometer}
        onChangeText={setOdometer}
        placeholder="12500"
        keyboardType="numeric"
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
      />

      <Text style={[styles.label, { color: colors.text }]}>Vehicle Type</Text>
      <View style={styles.chips}>
        {VEHICLE_TYPES.map((t) => {
          const active = vehicleType === t;
          return (
            <Pressable
              key={t}
              onPress={() => setVehicleType(t)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={{ color: active ? colors.primaryText : colors.text, fontWeight: "600" }}>
                {t}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.label, { color: colors.text }]}>Fuel Type</Text>
      <View style={styles.chips}>
        {FUEL_TYPES.map((f) => {
          const active = fuelType === f;
          return (
            <Pressable
              key={f}
              onPress={() => setFuelType(f)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={{ color: active ? colors.primaryText : colors.text, fontWeight: "600" }}>
                {f}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => setIsDefault((d) => !d)} style={styles.toggleRow}>
        <Text style={{ color: colors.text, fontWeight: "600" }}>Set as default vehicle</Text>
        <Text style={{ color: isDefault ? colors.primary : colors.textSecondary, fontWeight: "700" }}>
          {isDefault ? "YES" : "NO"}
        </Text>
      </Pressable>

      <Pressable
        onPress={handleSave}
        disabled={isLoading}
        style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: isLoading ? 0.7 : 1 }]}
      >
        {isLoading ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <Text style={[styles.saveText, { color: colors.primaryText }]}>Save Vehicle</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  row: { flexDirection: "row", gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    marginTop: 8,
  },
  saveBtn: { borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 12 },
  saveText: { fontSize: 16, fontWeight: "700" },
});

