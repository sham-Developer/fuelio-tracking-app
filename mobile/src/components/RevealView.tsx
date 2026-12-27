import React from "react";
import { StyleProp, ViewStyle } from "react-native";
import { FadeInView, RevealAnimation } from "./FadeInView";

interface RevealViewProps {
  children: React.ReactNode;
  delay?: number;
  animation?: RevealAnimation;
  style?: StyleProp<ViewStyle>;
}

export function RevealView({
  children,
  delay = 0,
  animation = "fade-up",
  style,
}: RevealViewProps) {
  return (
    <FadeInView animation={animation} delay={delay} style={style}>
      {children}
    </FadeInView>
  );
}
