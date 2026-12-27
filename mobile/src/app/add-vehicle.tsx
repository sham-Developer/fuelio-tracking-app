import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useVehicleStore } from "@/store/vehicleStore";
import { vehiclesApi } from "@/services/api";
import { useTheme } from "@/theme";
import type { FuelType, VehicleType } from "@/types";

const VEHICLE_TYPES: VehicleType[] = ["Bike", "Scooter", "Car", "Other"];
const FUEL_TYPES: FuelType[] = ["Petrol", "Diesel", "CNG", "Electric"];

export default function AddVehicleScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const { vehicles, addVehicle, fetchVehicles, isLoading } = useVehicleStore();

  const [name, setName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [odometer, setOdometer] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("Bike");
  const [fuelType, setFuelType] = useState<FuelType>("Petrol");
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    if (!editId) return;
    const v = vehicles.find((item) => item.id === editId);
    if (v) {
      setName(v.name);
      setRegistrationNumber(v.registration_number);
      setBrand(v.brand);
      setModel(v.model);
      setOdometer(String(v.current_odometer_km));
      setVehicleType(v.vehicle_type);
      setFuelType(v.fuel_type);
      setIsDefault(v.is_default);
    }
  }, [editId, vehicles]);

  const slideY = useRef(new Animated.Value(600)).current;

  useEffect(() => {
    Animated.timing(slideY, {
      toValue: 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [slideY]);

  const showAlert = (title: string, message: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.alert(`${title}: ${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const handleSave = async () => {
    if (!name.trim() || !registrationNumber.trim() || !brand.trim() || !model.trim()) {
      showAlert("Missing fields", "Please fill in all required vehicle details.");
      return;
    }
    const odoVal = Number(odometer || "0");
    if (!Number.isFinite(odoVal) || odoVal < 0) {
      showAlert("Invalid odometer", "Please enter a valid odometer reading.");
      return;
    }

    const payload = {
      name: name.trim(),
      registration_number: registrationNumber.trim().toUpperCase(),
      brand: brand.trim(),
      model: model.trim(),
      vehicle_type: vehicleType,
      fuel_type: fuelType,
      current_odometer_km: odoVal,
      is_default: isDefault,
    };

    let ok = false;
    if (editId) {
      try {
        await vehiclesApi.update(editId, payload);
        await fetchVehicles();
        ok = true;
      } catch {
        ok = false;
      }
    } else {
      ok = await addVehicle(payload);
    }

    if (ok) {
      router.back();
    } else {
      showAlert("Error", "Could not save vehicle.");
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.backdrop}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Pressable style={styles.backdropTouch} onPress={() => router.back()} />
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom, 24) + 12,
            transform: [{ translateY: slideY }],
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>
                {editId ? "Edit vehicle" : "Add vehicle"}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Enter your vehicle details to start tracking fuel.
              </Text>
            </View>
            <Pressable
              onPress={() => router.back()}
              style={[styles.closeBtn, { backgroundColor: colors.background }]}
              hitSlop={8}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Vehicle Name *</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Daily Commuter"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />

          <Text style={[styles.label, { color: colors.text }]}>Registration Number *</Text>
          <TextInput
            value={registrationNumber}
            onChangeText={setRegistrationNumber}
            placeholder="e.g. MH12AB1234"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
            style={[
              styles.input,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.text }]}>Brand *</Text>
              <TextInput
                value={brand}
                onChangeText={setBrand}
                placeholder="Honda"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.text }]}>Model *</Text>
              <TextInput
                value={model}
                onChangeText={setModel}
                placeholder="Activa 6G"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Current Odometer (km)</Text>
          <TextInput
            value={odometer}
            onChangeText={setOdometer}
            placeholder="12500"
            placeholderTextColor={colors.textSecondary}
            keyboardType="decimal-pad"
            style={[
              styles.input,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />

          <Text style={[styles.label, { color: colors.text }]}>Vehicle Type</Text>
          <View style={styles.chipRow}>
            {VEHICLE_TYPES.map((t) => {
              const active = t === vehicleType;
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
                  <Text
                    style={{
                      color: active ? colors.primaryText : colors.text,
                      fontWeight: "600",
                      fontSize: 13,
                    }}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Fuel Type</Text>
          <View style={styles.chipRow}>
            {FUEL_TYPES.map((f) => {
              const active = f === fuelType;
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
                  <Text
                    style={{
                      color: active ? colors.primaryText : colors.text,
                      fontWeight: "600",
                      fontSize: 13,
                    }}
                  >
                    {f}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => setIsDefault((v) => !v)}
            style={styles.defaultRow}
          >
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
              Set as default vehicle
            </Text>
            <Text
              style={{
                color: isDefault ? colors.primary : colors.textSecondary,
                fontWeight: "700",
              }}
            >
              {isDefault ? "YES" : "NO"}
            </Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.cancelBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cancelBtnText, { color: colors.text }]}>Cancel</Text>
            </Pressable>

            <Pressable
              onPress={handleSave}
              disabled={isLoading}
              style={[
                styles.saveBtn,
                { backgroundColor: colors.primary, opacity: isLoading ? 0.7 : 1 },
              ]}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.primaryText} />
              ) : (
                <Text style={[styles.saveBtnText, { color: colors.primaryText }]}>
                  Save vehicle
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    justifyContent: "flex-end",
  },
  backdropTouch: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "90%",
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  scrollContent: { paddingBottom: 8 },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 18,
    gap: 12,
  },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  subtitle: { fontSize: 13, marginTop: 4 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 14,
  },
  row: { flexDirection: "row", gap: 12 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  defaultRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: 12,
  },
  footerRow: { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "700" },
  saveBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { fontSize: 15, fontWeight: "700" },
});
