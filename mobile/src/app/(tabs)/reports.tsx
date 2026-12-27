import React, { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MiniBarChart } from "@/components/MiniBarChart";
import { RevealView } from "@/components/RevealView";
import { useAuthStore } from "@/store/authStore";
import { useFuelStore } from "@/store/fuelStore";
import { useTheme } from "@/theme";
import { exportRecordsAsPdf } from "@/utils/pdfExport";

export default function ReportsScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((s) => s.user);
  const { report, fetchReport } = useFuelStore();
  const [refreshing, setRefreshing] = useState(false);

  const onManualRefresh = async () => {
    setRefreshing(true);
    await fetchReport();
    setRefreshing(false);
  };
  const currencySymbol = user?.currency === "USD" ? "$" : "₹";

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  useFocusEffect(
    useCallback(() => {
      fetchReport();
    }, [fetchReport])
  );

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onManualRefresh} />}
    >
      <Text style={[styles.pageTitle, { color: colors.text }]}>Reports</Text>
      <Text style={[styles.pageSub, { color: colors.textSecondary }]}>
        Understand your fuel spending and mileage
      </Text>

      {/* Dark forest green hero summary card matching Figma 06 · Mobile · Reports */}
      <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 10 }}>
        <Pressable
          onPress={() =>
            exportRecordsAsPdf(
              "Fuelio — Fuel Reports",
              ["Month", "Expense", "Fuel (L)", "Distance (km)"],
              (report?.monthly ?? []).map((m: any) => [
                m.month || m.label || "",
                `${currencySymbol}${(m.total_expense ?? m.expense ?? 0).toFixed(2)}`,
                (m.total_fuel ?? m.fuel ?? 0).toFixed(1),
                (m.total_distance_km ?? m.distance ?? 0).toFixed(0),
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
      <RevealView delay={50}>
        <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
          <Text style={[styles.heroLabel, { color: colors.accent }]}>Total spent</Text>
          <Text style={[styles.heroValue, { color: colors.primaryText }]}>
            {currencySymbol}
            {(report?.total_expense ?? 0).toFixed(0)}
          </Text>
          <View style={styles.heroStats}>
            <Text style={[styles.heroMeta, { color: "#D6E8E4" }]}>
              {(report?.total_fuel ?? 0).toFixed(1)} L fuel purchased
            </Text>
            <Text style={[styles.heroMeta, { color: "#D6E8E4" }]}>
              {(report?.total_distance_km ?? 0).toFixed(0)} km tracked
            </Text>
          </View>
        </View>
      </RevealView>

      <RevealView delay={140}>
        <MiniBarChart
          title="Spending trend"
          subtitle="Monthly overview"
          valuePrefix={currencySymbol}
          data={(report?.monthly ?? []).slice(-6).map((m) => ({
            label: m.label.split(" ")[0],
            value: m.expense,
          }))}
        />
      </RevealView>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick insights</Text>
      {(report?.by_vehicle ?? []).map((v) => (
        <View
          key={v.vehicle_id}
          style={[
            styles.row,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: colors.iconBg }]}>
            <Ionicons name="car-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: colors.text }]}>{v.vehicle_name}</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              {v.entries} entries · {v.distance_km.toFixed(0)} km ·{" "}
              {v.avg_mileage ? `${v.avg_mileage} avg` : "no mileage yet"}
            </Text>
          </View>
          <Text style={[styles.amount, { color: colors.text }]}>
            {currencySymbol}
            {v.expense.toFixed(0)}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 36 },
  pageTitle: { fontSize: 26, fontWeight: "800", letterSpacing: -0.4 },
  pageSub: { fontSize: 13, marginTop: 2, marginBottom: 16 },
  heroCard: {
    borderRadius: 22,
    padding: 22,
  },
  heroLabel: { fontSize: 12, fontWeight: "700", marginBottom: 6 },
  heroValue: { fontSize: 34, fontWeight: "800", letterSpacing: -0.6 },
  heroStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  heroMeta: { fontSize: 12, fontWeight: "500" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginTop: 22, marginBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 14, fontWeight: "700" },
  sub: { fontSize: 12, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: "800" },
});
