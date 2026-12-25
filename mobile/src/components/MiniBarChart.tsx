import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme";

interface BarPoint {
  label: string;
  value: number;
}

interface MiniBarChartProps {
  title: string;
  subtitle?: string;
  data: BarPoint[];
  valuePrefix?: string;
}

function AnimatedBar({
  label,
  value,
  maxValue,
  isPeak,
  valuePrefix,
  index,
}: {
  label: string;
  value: number;
  maxValue: number;
  isPeak: boolean;
  valuePrefix: string;
  index: number;
}) {
  const { colors } = useTheme();
  const scaleY = useRef(new Animated.Value(0)).current;
  const heightPct = Math.max((value / maxValue) * 100, 10);

  useEffect(() => {
    scaleY.setValue(0);
    Animated.spring(scaleY, {
      toValue: 1,
      delay: index * 60,
      tension: 55,
      friction: 9,
      useNativeDriver: true,
    }).start();
  }, [index, scaleY, value]);

  return (
    <View style={styles.barItem}>
      <Text style={[styles.barValue, { color: colors.textSecondary }]}>
        {valuePrefix}
        {Math.round(value)}
      </Text>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        <Animated.View
          style={[
            styles.fill,
            {
              height: `${heightPct}%`,
              backgroundColor: isPeak ? colors.primary : colors.accent,
              transform: [{ scaleY }],
            },
          ]}
        />
      </View>
      <Text style={[styles.barLabel, { color: colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

export function MiniBarChart({
  title,
  subtitle = "Recent months",
  data,
  valuePrefix = "",
}: MiniBarChartProps) {
  const { colors } = useTheme();
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        </View>
        <View style={[styles.pill, { backgroundColor: colors.iconBg }]}>
          <Text style={[styles.pillText, { color: colors.primary }]}>Live</Text>
        </View>
      </View>

      {data.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textSecondary }]}>
          No data recorded yet.
        </Text>
      ) : (
        <View style={styles.barsRow}>
          {data.map((item, idx) => (
            <AnimatedBar
              key={`${item.label}-${idx}`}
              label={item.label}
              value={item.value}
              maxValue={maxValue}
              isPeak={item.value === maxValue && maxValue > 0}
              valuePrefix={valuePrefix}
              index={idx}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    marginTop: 14,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  empty: {
    fontSize: 13,
    paddingVertical: 18,
    textAlign: "center",
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 144,
    gap: 8,
  },
  barItem: {
    flex: 1,
    alignItems: "center",
    height: "100%",
    justifyContent: "flex-end",
  },
  barValue: {
    fontSize: 10,
    marginBottom: 4,
  },
  track: {
    width: "72%",
    maxWidth: 30,
    height: 94,
    borderRadius: 8,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  fill: {
    width: "100%",
    borderRadius: 8,
  },
  barLabel: {
    fontSize: 11,
    marginTop: 6,
    fontWeight: "600",
  },
});
