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
import { useFuelStore } from "@/store/fuelStore";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";

function formatDisplayDate(date: Date): string {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const day = date.getDate();
  const month = months[date.getMonth()];
  let hours = date.getHours();
  const mins = date.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day} ${month}, ${hours}:${mins} ${ampm}`;
}

function parseDisplayDate(label: string, fallback: Date): string {
  const trimmed = label.trim();
  if (!trimmed) return fallback.toISOString();

  const months: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };

  // Matches "27 Dec, 6:22 PM" or "27 Dec 2026, 6:22 PM"
  const m = trimmed.match(
    /^(\d{1,2})\s+([A-Za-z]{3})(?:\s+(\d{4}))?(?:,?\s+(\d{1,2}):(\d{2})\s*(AM|PM)?)?$/i
  );
  if (m) {
    const day = Number(m[1]);
    const mon = months[m[2].toLowerCase()];
    const year = m[3] ? Number(m[3]) : fallback.getFullYear();
    let hr = m[4] ? Number(m[4]) : 12;
    const min = m[5] ? Number(m[5]) : 0;
    const ampm = m[6]?.toUpperCase();
    if (ampm === "PM" && hr < 12) hr += 12;
    if (ampm === "AM" && hr === 12) hr = 0;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return new Date(year, mon, day, hr, min, 0).toISOString();
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  return fallback.toISOString();
}

export default function AddEntryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    scannedOdometer?: string;
    ocrUsed?: string;
    editId?: string;
  }>();
  const { vehicles, fetchVehicles } = useVehicleStore();
  const { entries, createEntry, fetchDashboard, fetchEntries } = useFuelStore();

  const [vehicleId, setVehicleId] = useState<string>("");
  const [stationName, setStationName] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [quantity, setQuantity] = useState("");
  const [dateTimeLabel, setDateTimeLabel] = useState(() => formatDisplayDate(new Date()));
  const [fuelType, setFuelType] = useState("Regular");
  const [odometer, setOdometer] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [notes, setNotes] = useState("");
  const [ocrUsed, setOcrUsed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const slideY = useRef(new Animated.Value(600)).current;

  useEffect(() => {
    Animated.timing(slideY, {
      toValue: 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [slideY]);

  useEffect(() => {
    fetchVehicles();
    if (entries.length === 0) {
      fetchEntries({ sort: "newest" });
    }
  }, [fetchVehicles, fetchEntries, entries.length]);

  useEffect(() => {
    if (params.editId && entries.length > 0) {
      const target = entries.find((e) => e.id === params.editId);
      if (target) {
        setVehicleId(target.vehicle_id);
        setOdometer(String(target.odometer_km));
        setQuantity(String(target.fuel_quantity));
        setTotalAmount(String(target.total_amount));
        setDateTimeLabel(formatDisplayDate(new Date(target.refuel_date)));
        if (target.station_name) setStationName(target.station_name);
        if (target.notes) {
          const parts = target.notes.split("•").map((p) => p.trim());
          const extraNotes: string[] = [];
          for (const p of parts) {
            if (p.startsWith("Fuel:")) setFuelType(p.replace("Fuel:", "").trim());
            else if (p.startsWith("Payment:")) setPaymentMethod(p.replace("Payment:", "").trim());
            else if (p) extraNotes.push(p);
          }
          setNotes(extraNotes.join(" • "));
        }
        return;
      }
    }

    if (!vehicleId || entries.length === 0) return;
    const latest = [...entries]
      .filter((e) => e.vehicle_id === vehicleId)
      .sort(
        (a, b) =>
          new Date(b.refuel_date).getTime() - new Date(a.refuel_date).getTime()
      )[0];
    if (!latest) return;

    if (!stationName && latest.station_name) setStationName(latest.station_name);
    if (!totalAmount && latest.total_amount) setTotalAmount(String(latest.total_amount));
    if (!quantity && latest.fuel_quantity) setQuantity(String(latest.fuel_quantity));

    if (latest.notes) {
      const parts = latest.notes.split("•").map((p) => p.trim());
      const extraNotes: string[] = [];
      for (const p of parts) {
        if (p.startsWith("Fuel:")) {
          setFuelType(p.replace("Fuel:", "").trim());
        } else if (p.startsWith("Payment:")) {
          setPaymentMethod(p.replace("Payment:", "").trim());
        } else if (p) {
          extraNotes.push(p);
        }
      }
      if (!notes && extraNotes.length > 0) {
        setNotes(extraNotes.join(" • "));
      }
    }
  }, [vehicleId, entries, params.editId]);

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

  const parsedAmount = Number(totalAmount);
  const parsedQty = Number(quantity);
  const livePricePerLitre =
    Number.isFinite(parsedAmount) &&
    Number.isFinite(parsedQty) &&
    parsedAmount > 0 &&
    parsedQty > 0
      ? (parsedAmount / parsedQty).toFixed(2)
      : null;

  const showAlert = (title: string, message: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.alert(`${title}: ${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const handleSubmit = async () => {
    if (!vehicleId) {
      showAlert("Select vehicle", "Please add and select a vehicle first.");
      return;
    }
    const odo = Number(odometer);
    const qty = Number(quantity);
    const tot = totalAmount ? Number(totalAmount) : undefined;
    const ppl = tot && qty > 0 ? Number((tot / qty).toFixed(2)) : undefined;

    if (!Number.isFinite(odo) || odo < 0 || !Number.isFinite(qty) || qty <= 0) {
      showAlert("Invalid values", "Enter a valid odometer reading and litres.");
      return;
    }
    if (tot === undefined || tot <= 0) {
      showAlert("Amount required", "Enter the total amount paid.");
      return;
    }

    const combinedNotes = [
      fuelType.trim() ? `Fuel: ${fuelType.trim()}` : "",
      paymentMethod.trim() ? `Payment: ${paymentMethod.trim()}` : "",
      notes.trim(),
    ]
      .filter(Boolean)
      .join(" • ");

    setSubmitting(true);
    const result = await createEntry({
      vehicle_id: vehicleId,
      refuel_date: parseDisplayDate(dateTimeLabel, new Date()),
      odometer_km: odo,
      fuel_quantity: qty,
      total_amount: tot,
      price_per_litre: ppl,
      is_full_tank: true,
      station_name: stationName.trim() || undefined,
      notes: combinedNotes || undefined,
      ocr_used: ocrUsed,
    });
    setSubmitting(false);

    if (result.ok) {
      if (result.savedOffline) {
        setToastMsg("Saved offline — queued to sync");
        setTimeout(() => {
          router.back();
        }, 1200);
      } else {
        setToastMsg("Fuel entry saved!");
        // Refresh in background so the drawer closes immediately
        Promise.all([
          fetchEntries({ sort: "newest" }),
          fetchDashboard({ vehicle_id: vehicleId }),
        ]);
        setTimeout(() => {
          router.back();
        }, 700);
      }
    } else {
      showAlert("Error", "Could not save fuel entry.");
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
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>
                {params.editId ? "Edit petrol expense" : "Add petrol expense"}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Details from your last fill-up are editable.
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

          {/* Vehicle */}
          <Text style={[styles.label, { color: colors.text }]}>Vehicle</Text>
          {vehicles.length === 0 ? (
            <Pressable
              onPress={() => router.push("/add-vehicle")}
              style={[
                styles.emptyVehicleBtn,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 14 }}>
                Add a vehicle first
              </Text>
            </Pressable>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.vehicleRow}
            >
              {vehicles.map((v) => {
                const selected = v.id === vehicleId;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => setVehicleId(v.id)}
                    style={[
                      styles.vehicleChip,
                      {
                        backgroundColor: selected ? colors.primary : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? colors.primaryText : colors.text,
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      {v.name}
                    </Text>
                    {v.is_default && (
                      <Text
                        style={{
                          color: selected ? colors.primaryText : colors.textSecondary,
                          fontSize: 11,
                          opacity: 0.85,
                        }}
                      >
                        (Default)
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Station */}
          <Text style={[styles.label, { color: colors.text }]}>Station</Text>
          <TextInput
            value={stationName}
            onChangeText={setStationName}
            placeholder="Shell City Centre"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          {/* Amount + Litres */}
          <View style={styles.row}>
            <View style={styles.halfCol}>
              <Text style={[styles.label, { color: colors.text }]}>Amount</Text>
              <View
                style={[
                  styles.inputWithAdornment,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.adornment, { color: colors.text }]}>₹</Text>
                <TextInput
                  value={totalAmount}
                  onChangeText={setTotalAmount}
                  placeholder="210.42"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  style={[styles.flexInput, { color: colors.text }]}
                />
              </View>
            </View>

            <View style={styles.halfCol}>
              <Text style={[styles.label, { color: colors.text }]}>Litres</Text>
              <View
                style={[
                  styles.inputWithAdornment,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TextInput
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="2"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  style={[styles.flexInput, { color: colors.text }]}
                />
                <Text style={[styles.adornment, { color: colors.textSecondary }]}>L</Text>
              </View>
            </View>
          </View>

          {/* Date & time + Fuel type */}
          {livePricePerLitre && (
            <Text style={[styles.pplHint, { color: colors.primary }]}>
              Price per litre: ₹ {livePricePerLitre} / L
            </Text>
          )}
          <View style={styles.row}>
            <View style={styles.halfCol}>
              <Text style={[styles.label, { color: colors.text }]}>Date &amp; time</Text>
              <TextInput
                value={dateTimeLabel}
                onChangeText={setDateTimeLabel}
                placeholder="5 Dec, 8:30 AM"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <View style={styles.halfCol}>
              <Text style={[styles.label, { color: colors.text }]}>Fuel type</Text>
              <TextInput
                value={fuelType}
                onChangeText={setFuelType}
                placeholder="Regular"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>
          </View>

          {/* Odometer + Camera */}
          <Text style={[styles.label, { color: colors.text }]}>Odometer</Text>
          <View style={styles.odometerRow}>
            <TextInput
              value={odometer}
              onChangeText={(t) => {
                setOdometer(t);
                setOcrUsed(false);
              }}
              placeholder="Enter reading (km)"
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                styles.odometerInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
            <Pressable
              onPress={() => router.push("/scan-odometer")}
              style={[styles.cameraBtn, { backgroundColor: colors.iconBg }]}
            >
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={[styles.cameraBtnText, { color: colors.text }]}>
                Camera
              </Text>
            </Pressable>
          </View>

          {/* Payment + Notes */}
          <View style={styles.row}>
            <View style={styles.halfCol}>
              <Text style={[styles.label, { color: colors.text }]}>Payment</Text>
              <TextInput
                value={paymentMethod}
                onChangeText={setPaymentMethod}
                placeholder="Cash"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <View style={styles.halfCol}>
              <Text style={[styles.label, { color: colors.text }]}>Notes</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional note"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>
          </View>

          {/* Footer Buttons */}
          <View style={styles.footerRow}>
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.cancelBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.cancelBtnText, { color: colors.text }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: submitting ? 0.7 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.primaryText} />
              ) : (
                <Text style={[styles.saveBtnText, { color: colors.primaryText }]}>
                  Save expense
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </Animated.View>
      {toastMsg && (
        <View
          style={{
            position: "absolute",
            top: Math.max(insets.top, 20) + 16,
            left: 24,
            right: 24,
            backgroundColor: "#133A31",
            borderRadius: 14,
            paddingHorizontal: 16,
            paddingVertical: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            zIndex: 100,
            elevation: 8,
          }}
        >
          <Ionicons name="checkmark-circle" size={18} color="#4ADE80" />
          <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
            {toastMsg}
          </Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    justifyContent: "flex-end",
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "90%",
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  vehicleRow: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 14,
  },
  vehicleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  emptyVehicleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 14,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 14,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  halfCol: {
    flex: 1,
  },
  pplHint: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: -6,
    marginBottom: 12,
  },
  inputWithAdornment: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  adornment: {
    fontSize: 15,
    fontWeight: "600",
    marginRight: 6,
  },
  flexInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
  },
  odometerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  odometerInput: {
    flex: 1,
    marginBottom: 0,
  },
  cameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#E6F0EC",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  cameraBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  footerRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
  saveBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
