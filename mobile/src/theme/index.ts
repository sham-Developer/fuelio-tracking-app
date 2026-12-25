import { useColorScheme } from "react-native";

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  primary: string;
  primaryText: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  iconBg: string;
}

// Design tokens from Figma: "Fuelio · Product Design" (01 · Foundations & components)
export const lightTheme: ThemeColors = {
  background: "#F2F5F4", // Canvas
  surface: "#FFFFFF", // Surface
  surfaceAlt: "#E8EFED",
  border: "#E0E7E5", // Border
  text: "#172825", // Ink
  textSecondary: "#75827F", // Muted
  primary: "#173D37", // Primary
  primaryText: "#FFFFFF",
  accent: "#65B7A7", // Accent
  success: "#24796D", // Success
  warning: "#D97706",
  danger: "#DC2626",
  iconBg: "#E6F0ED",
};

export const darkTheme: ThemeColors = {
  background: "#0E1A18",
  surface: "#152522",
  surfaceAlt: "#1D332F",
  border: "#25403B",
  text: "#F2F5F4",
  textSecondary: "#95A8A4",
  primary: "#65B7A7",
  primaryText: "#0E1A18",
  accent: "#24796D",
  success: "#65B7A7",
  warning: "#F59E0B",
  danger: "#EF4444",
  iconBg: "#1F3934",
};

export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  return { colors: isDark ? darkTheme : lightTheme, isDark };
}
