import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useAuthStore } from "@/store/authStore";
import { useTheme } from "@/theme";

export default function RootLayout() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const { colors, isDark } = useTheme();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="add-entry"
          options={{ title: "Add Fuel Entry", presentation: "modal" }}
        />
        <Stack.Screen
          name="add-vehicle"
          options={{ title: "Add Vehicle", presentation: "modal" }}
        />
        <Stack.Screen
          name="scan-odometer"
          options={{ title: "Scan Odometer", headerShown: false }}
        />
      </Stack>
    </>
  );
}

