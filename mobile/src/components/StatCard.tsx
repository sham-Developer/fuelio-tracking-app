import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FadeInView } from "@/components/FadeInView";
import { useTheme } from "@/theme";

interface StatCardProps {
  label: string;
  value: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function StatCard({ label, value, subtitle, icon }: StatCardProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {icon ? (
        <FadeInView animation="zoom-in" delay={140}>
          <View style={[styles.iconBadge, { backgroundColor: colors.iconBg }]}>
            <Ionicons name={icon} size={18} color={colors.primary} />
          </View>
        </FadeInView>
      ) : null}
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <FadeInView animation="zoom-in" delay={180}>
        <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
          {value}
        </Text>
      </FadeInView>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "46%",
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 4,
  },
  value: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    marginTop: 4,
  },
});
