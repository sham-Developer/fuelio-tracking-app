import React, { useEffect, useState } from "react";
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
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useFuelStore } from "@/store/fuelStore";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";

export default function AddEntryScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ scannedOdometer?: string; ocrUsed?: string }>();
  const { vehicles, fetchVehicles } = useVehicleStore();
  const { createEntry, fetchDashboard } = useFuelStore();

  const [vehicleId, setVehicleId] = useState<string>("");
  const [odometer, setOdometer] = useState("");
  const [quantity, setQuantity] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [pricePerLitre, setPricePerLitre] = useState("");
  const [isFullTank, setIsFullTank] = useState(true);
  const [stationName, setStationName] = useState("");
  const [notes, setNotes] = useState("");
  const [ocrUsed, setOcrUsed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  useEffect(() => {
    if (!vehicleId && vehicles.length > 0) {
      const def = vehicles.find((v) => v.is_default) || vehicles[0];
      setVehicleId(def.id);
    }
  }, [vehicles, vehicleId]);

  useEffect(() => {
    if (params.scannedOdometer) {
      setOdometer(params.scannedOdometer);
      setOcrUsed(params.ocrUsed === "true");
    }
  }, [params.scannedOdometer, params.ocrUsed]);

  const handleQuantityOrTotal = (nextQty: string, nextTotal: string) => {
    setQuantity(nextQty);
    setTotalAmount(nextTotal);
    const q = Number(nextQty);
    const t = Number(nextTotal);
    if (q > 0 && t > 0) {
      setPricePerLitre((t / q).toFixed(2));
    }
  };

  const handleSubmit = async () => {
    if (!vehicleId) {
      Alert.alert("Select vehicle", "Please add and select a vehicle first.");
      return;
    }
    const odo = Number(odometer);
    const qty = Number(quantity);
    const tot = totalAmount ? Number(totalAmount) : undefined;
    const ppl = pricePerLitre ? Number(pricePerLitre) : undefined;

    if (!Number.isFinite(odo) || odo < 0 || !Number.isFinite(qty) || qty <= 0) {
      Alert.alert("Invalid values", "Enter a valid odometer reading and fuel quantity.");
      return;
    }
    if ((tot === undefined || tot <= 0) && (ppl === undefined || ppl <= 0)) {
      Alert.alert("Amount required", "Enter total amount paid or price per litre.");
      return;
    }

    setSubmitting(true);
    const result = await createEntry({
      vehicle_id: vehicleId,
      refuel_date: new Date().toISOString(),
      odometer_km: odo,
      fuel_quantity: qty,
      total_amount: tot,
      price_per_litre: ppl,
      is_full_tank: isFullTank,
      station_name: stationName.trim() || undefined,
      notes: notes.trim() || undefined,
      ocr_used: ocrUsed,
    });
    setSubmitting(false);

    if (result.ok) {
      if (result.savedOffline) {
        Alert.alert(
          "Saved Offline",
          "No connection detected. This entry was saved locally in SQLite and will sync when you are back online."
        );
      } else {
        await fetchDashboard();
      }
      router.back();
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.label, { color: colors.text }]}>Vehicle</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        {vehicles.map((v) => {
          const active = vehicleId === v.id;
          return (
            <Pressable
              key={v.id}
              onPress={() => setVehicleId(v.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={{ color: active ? colors.primaryText : colors.text, fontWeight: "600" }}>
                {v.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.label, { color: colors.text }]}>Odometer Reading (km) *</Text>
      <View style={styles.odoRow}>
        <TextInput
          value={odometer}
          onChangeText={(val) => {
            setOdometer(val);
            setOcrUsed(false);
          }}
          placeholder="e.g. 14250"
          keyboardType="numeric"
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.input,
            {
              flex: 1,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
        <Pressable
          onPress={() => router.push("/scan-odometer")}
          style={[styles.scanBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="camera-outline" size={20} color={colors.primaryText} />
          <Text style={{ color: colors.primaryText, fontWeight: "700", fontSize: 13 }}>Scan</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>Quantity (L) *</Text>
          <TextInput
            value={quantity}
            onChangeText={(v) => handleQuantityOrTotal(v, totalAmount)}
            placeholder="5.5"
            keyboardType="decimal-pad"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.text }]}>Total Paid *</Text>
          <TextInput
            value={totalAmount}
            onChangeText={(v) => handleQuantityOrTotal(quantity, v)}
            placeholder="550"
            keyboardType="decimal-pad"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />
        </View>
      </View>

      <Text style={[styles.label, { color: colors.text }]}>Price per Litre (auto-calculated)</Text>
      <TextInput
        value={pricePerLitre}
        onChangeText={setPricePerLitre}
        placeholder="100.00"
        keyboardType="decimal-pad"
        placeholderTextColor={colors.textSecondary}
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
        ]}
      />

      <Pressable onPress={() => setIsFullTank((f) => !f)} style={styles.toggleRow}>
        <Text style={{ color: colors.text, fontWeight: "600" }}>Full tank refuel</Text>
        <Text style={{ color: isFullTank ? colors.primary : colors.textSecondary, fontWeight: "700" }}>
          {isFullTank ? "YES (verified mileage)" : "NO (partial)"}
        </Text>
      </Pressable>

      <Text style={[styles.label, { color: colors.text }]}>Fuel Station (optional)</Text>
      <TextInput
        value={stationName}
        onChangeText={setStationName}
        placeholder="e.g. IndianOil Highway"
        placeholderTextColor={colors.textSecondary}
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
        ]}
      />

      <Text style={[styles.label, { color: colors.text }]}>Notes (optional)</Text>
      <TextInput
        value={notes}
        onChangeText={setNotes}
        placeholder="Any notes..."
        placeholderTextColor={colors.textSecondary}
        multiline
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            color: colors.text,
            minHeight: 72,
            textAlignVertical: "top",
          },
        ]}
      />

      <View style={styles.btnRow}>
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.cancelBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          style={[
            styles.saveBtn,
            { flex: 1, backgroundColor: colors.primary, opacity: submitting ? 0.7 : 1 },
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <Text style={[styles.saveText, { color: colors.primaryText }]}>Save expense</Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  odoRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  row: { flexDirection: "row", gap: 10 },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    marginTop: 6,
  },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 18 },
  cancelBtn: {
    flex: 0.7,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600" },
  saveBtn: { borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  saveText: { fontSize: 15, fontWeight: "700" },
});

