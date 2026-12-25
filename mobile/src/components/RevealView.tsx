import React, { useEffect, useRef } from "react";
import { Animated, type ViewStyle, type StyleProp } from "react-native";

interface RevealViewProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth fade-in + slide-up reveal animation using the native driver.
 * Zero extra dependencies; works smoothly in Expo Go and EAS builds.
 */
export function RevealView({
  children,
  delay = 0,
  duration = 420,
  offsetY = 16,
  style,
}: RevealViewProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        delay,
        tension: 65,
        friction: 11,
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, duration, opacity, translateY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

