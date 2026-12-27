import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFuelStore } from "@/store/fuelStore";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";
import { fuelApi } from "@/services/api";
import { parseImportText } from "@/utils/importParser";
import { FadeInView } from "@/components/FadeInView";

const SAMPLE_TEXT = `26.12.2026 - Rs. 200 - 12800.6 (1.85 L) - red starting
22.12.2026 - Rs. 200 - 12704.4 (1.85 L)`;

export default function ImportEntriesScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { vehicles, fetchVehicles } = useVehicleStore();
  const { entries, createEntry, fetchDashboard, fetchEntries, fetchReport } = useFuelStore();

  const [vehicleId, setVehicleId] = useState("");
  const [rawText, setRawText] = useState("");
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  useEffect(() => {
    if (!vehicleId && vehicles.length > 0) {
      const def = vehicles.find((v) => v.is_default) || vehicles[0];
      setVehicleId(def.id);
    }
  }, [vehicles, vehicleId]);

  const parsed = useMemo(() => parseImportText(rawText), [rawText]);

  const showAlert = (title: string, message: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.alert(`${title}: ${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const handleImport = async () => {
    if (!vehicleId) {
      showAlert("Select vehicle", "Please add and select a vehicle first.");
      return;
    }
    if (parsed.length === 0) {
      showAlert("No valid lines", "Paste at least one valid fuel log line.");
      return;
    }

    setImporting(true);
    let successCount = 0;
    let skippedCount = 0;

    // Sort oldest -> newest when inserting so mileage calculations stay chronological
    const chronological = [...parsed].sort(
      (a, b) => new Date(a.refuel_date).getTime() - new Date(b.refuel_date).getTime()
    );

    const payloads = chronological.map((item) => ({
      vehicle_id: vehicleId,
      refuel_date: item.refuel_date,
      odometer_km: item.odometer_km,
      fuel_quantity: item.fuel_quantity,
      total_amount: item.total_amount,
      price_per_litre: item.price_per_litre,
      is_full_tank: true,
      notes: item.notes,
      ocr_used: false,
    }));

    try {
      const res = await fuelApi.batchCreate(payloads);
      successCount = res.synced.length;
      skippedCount = res.skipped_duplicates;
    } catch {
      showAlert("Import failed", "Could not import entries. Check your connection.");
      setImporting(false);
      return;
    }

    await Promise.all([
      fetchEntries({ sort: "newest" }),
      fetchDashboard({ vehicle_id: vehicleId }),
      fetchReport(),
    ]);
    setImporting(false);

    showAlert(
      "Import complete",
      `Imported ${successCount} entries${skippedCount > 0 ? `, skipped ${skippedCount} duplicates` : ""}.`
    );
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/history");
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.scroll,
        { paddingTop: Math.max(insets.top, 16) + 12 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/history"))}
          hitSlop={8}
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "center",
            justifyContent: "center",
          }}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>
          Import Fuel Logs
        </Text>
      </View>

      <FadeInView delay={0}>
        <Text style={[styles.label, { color: colors.text }]}>Vehicle</Text>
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
                  {v.name} {v.is_default ? "(Default)" : ""}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </FadeInView>

      <FadeInView delay={60}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.text }]}>
            Paste existing fuel logs
          </Text>
          <Pressable onPress={() => setRawText(SAMPLE_TEXT)}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "700" }}>
              Use sample
            </Text>
          </Pressable>
        </View>
        <TextInput
          value={rawText}
          onChangeText={setRawText}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          placeholder={SAMPLE_TEXT}
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.textArea,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
      </FadeInView>

      {parsed.length > 0 && (
        <FadeInView delay={120}>
          <Text style={[styles.previewTitle, { color: colors.text }]}>
            Parsed Preview ({parsed.length})
          </Text>
          <ScrollView
            style={{ maxHeight: 320, marginBottom: 12 }}
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {parsed.map((item, idx) => (
              <View
                key={`${item.displayDate}-${item.odometer_km}-${idx}`}
                style={[
                  styles.previewCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.previewTop}>
                  <Text style={[styles.previewDate, { color: colors.text }]}>
                    {item.displayDate}
                  </Text>
                  <Text style={[styles.previewAmount, { color: colors.primary }]}>
                    ₹ {item.total_amount.toFixed(2)}
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  Odometer: {item.odometer_km} km • {item.fuel_quantity} L (₹{" "}
                  {item.price_per_litre}/L)
                </Text>
                {item.notes && (
                  <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }}>
                    Note: {item.notes}
                  </Text>
                )}
              </View>
            ))}
          </ScrollView>
        </FadeInView>
      )}

      <Pressable
        onPress={handleImport}
        disabled={importing || parsed.length === 0}
        style={[
          styles.importBtn,
          {
            backgroundColor: colors.primary,
            opacity: importing || parsed.length === 0 ? 0.6 : 1,
          },
        ]}
      >
        {importing ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <>
            <Ionicons name="cloud-upload-outline" size={18} color={colors.primaryText} />
            <Text style={[styles.importBtnText, { color: colors.primaryText }]}>
              Import {parsed.length} {parsed.length === 1 ? "entry" : "entries"}
            </Text>
          </>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 6 },
  vehicleRow: { flexDirection: "row", gap: 8, paddingBottom: 14 },
  vehicleChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    fontSize: 13,
    minHeight: 130,
    marginBottom: 16,
  },
  previewTitle: { fontSize: 14, fontWeight: "700", marginBottom: 8 },
  previewCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  previewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  previewDate: { fontSize: 13, fontWeight: "700" },
  previewAmount: { fontSize: 14, fontWeight: "800" },
  importBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 8,
  },
  importBtnText: { fontSize: 15, fontWeight: "700" },
});
