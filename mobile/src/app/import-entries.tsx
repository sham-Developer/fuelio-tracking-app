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
import { useFuelStore } from "@/store/fuelStore";
import { useVehicleStore } from "@/store/vehicleStore";
import { useTheme } from "@/theme";
import { parseImportText } from "@/utils/importParser";
import { FadeInView } from "@/components/FadeInView";

const SAMPLE_TEXT = `26.12.2026 - Rs. 200 - 12800.6 (1.85 L) - red starting
22.12.2026 - Rs. 200 - 12704.4 (1.85 L)`;

export default function ImportEntriesScreen() {
  const { colors } = useTheme();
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

    const existingKeys = new Set(
      entries
        .filter((e) => e.vehicle_id === vehicleId)
        .map((e) => {
          const d = new Date(e.refuel_date).toISOString().slice(0, 10);
          return `${d}|${e.odometer_km}|${e.fuel_quantity}|${e.total_amount}`;
        })
    );

    const toInsert = chronological.filter((item) => {
      const d = new Date(item.refuel_date).toISOString().slice(0, 10);
      const key = `${d}|${item.odometer_km}|${item.fuel_quantity}|${item.total_amount}`;
      if (existingKeys.has(key)) {
        skippedCount += 1;
        return false;
      }
      existingKeys.add(key);
      return true;
    });

    const CHUNK_SIZE = 5;
    for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
      const chunk = toInsert.slice(i, i + CHUNK_SIZE);
      const results = await Promise.all(
        chunk.map((item) =>
          createEntry({
            vehicle_id: vehicleId,
            refuel_date: item.refuel_date,
            odometer_km: item.odometer_km,
            fuel_quantity: item.fuel_quantity,
            total_amount: item.total_amount,
            price_per_litre: item.price_per_litre,
            is_full_tank: true,
            notes: item.notes,
            ocr_used: false,
          })
        )
      );
      successCount += results.filter((r) => r.ok).length;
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
    router.back();
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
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
