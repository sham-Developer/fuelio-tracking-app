import React, { useCallback, useRef } from "react";
import { Animated, StyleProp, ViewStyle } from "react-native";
import { useFocusEffect } from "expo-router";

export type RevealAnimation =
  | "fade-up"
  | "fade-down"
  | "slide-left"
  | "slide-right"
  | "zoom-in";

interface FadeInViewProps {
  children: React.ReactNode;
  animation?: RevealAnimation;
  delay?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

export function FadeInView({
  children,
  animation = "fade-up",
  delay = 0,
  duration = 280,
  style,
}: FadeInViewProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(
    new Animated.Value(
      animation === "slide-left" ? 28 : animation === "slide-right" ? -28 : 0
    )
  ).current;
  const translateY = useRef(
    new Animated.Value(
      animation === "fade-up" ? 18 : animation === "fade-down" ? -18 : 0
    )
  ).current;
  const scale = useRef(
    new Animated.Value(animation === "zoom-in" ? 0.88 : 1)
  ).current;

  useFocusEffect(
    useCallback(() => {
      opacity.setValue(0);
      if (animation === "slide-left") translateX.setValue(28);
      else if (animation === "slide-right") translateX.setValue(-28);
      if (animation === "fade-up") translateY.setValue(18);
      else if (animation === "fade-down") translateY.setValue(-18);
      if (animation === "zoom-in") scale.setValue(0.88);

      const animations: Animated.CompositeAnimation[] = [
        Animated.timing(opacity, {
          toValue: 1,
          duration,
          delay,
          useNativeDriver: true,
        }),
      ];

      if (animation === "slide-left" || animation === "slide-right") {
        animations.push(
          Animated.timing(translateX, {
            toValue: 0,
            duration,
            delay,
            useNativeDriver: true,
          })
        );
      } else if (animation === "fade-up" || animation === "fade-down") {
        animations.push(
          Animated.timing(translateY, {
            toValue: 0,
            duration,
            delay,
            useNativeDriver: true,
          })
        );
      } else if (animation === "zoom-in") {
        animations.push(
          Animated.spring(scale, {
            toValue: 1,
            delay,
            friction: 7,
            tension: 70,
            useNativeDriver: true,
          })
        );
      }

      const parallel = Animated.parallel(animations);
      parallel.start();
      return () => parallel.stop();
    }, [opacity, translateX, translateY, scale, animation, delay, duration])
  );

  return (
    <Animated.View
      style={[
        {
          opacity,
          transform: [{ translateX }, { translateY }, { scale }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
