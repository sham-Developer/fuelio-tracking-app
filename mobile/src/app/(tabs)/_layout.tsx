import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme";

function BrandHeader() {
  const { colors } = useTheme();
  return (
    <View style={styles.brandRow}>
      <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
        <Text style={[styles.logoText, { color: colors.primaryText }]}>F</Text>
      </View>
      <Text style={[styles.wordmark, { color: colors.text }]}>Fuelio</Text>
    </View>
  );
}

function HeaderAddButton() {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push("/add-entry")}
      style={[styles.headerAdd, { backgroundColor: colors.primary }]}
    >
      <Ionicons name="add" size={22} color={colors.primaryText} />
    </Pressable>
  );
}

function FloatingTabBar({ state, descriptors, navigation }: any) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
    home: "home-outline",
    vehicles: "car-outline",
    history: "receipt-outline",
    reports: "bar-chart-outline",
    profile: "person-outline",
  };

  return (
    <View
      style={[
        styles.tabBarWrapper,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, 12) + 4,
        },
      ]}
    >
      <View
        style={[
          styles.tabBar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const isFocused = state.index === index;

          const onPress = () => {
            if (!isFocused) {
              if (navigation?.emit) {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              } else {
                router.navigate(`/(tabs)/${route.name}` as any);
              }
            }
          };

          const iconName = iconMap[route.name] ?? "ellipse-outline";
          const color = isFocused ? colors.primary : colors.textSecondary;

          return (
            <React.Fragment key={route.key}>
              {index === 2 ? (
                <Pressable
                  onPress={() => router.push("/add-entry")}
                  style={[styles.centerFab, { backgroundColor: colors.primary }]}
                >
                  <Ionicons name="add" size={28} color={colors.primaryText} />
                </Pressable>
              ) : null}
              <Pressable onPress={onPress} style={styles.tabItem}>
                <Ionicons name={iconName} size={20} color={color} />
                <Text
                  style={[
                    styles.tabLabel,
                    { color, fontWeight: isFocused ? "700" : "500" },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerTitle: () => <BrandHeader />,
        headerRight: () => <HeaderAddButton />,
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="vehicles" options={{ title: "Vehicles" }} />
      <Tabs.Screen name="history" options={{ title: "Expenses" }} />
      <Tabs.Screen name="reports" options={{ title: "Reports" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { fontSize: 18, fontWeight: "800" },
  wordmark: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  headerAdd: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  tabBarWrapper: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 4,
  },
  tabBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    height: 66,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 6,
    elevation: 6,
    shadowColor: "#173D37",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  tabLabel: { fontSize: 10 },
  centerFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -26,
    elevation: 6,
    shadowColor: "#173D37",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
