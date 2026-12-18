/**
 * Small reward animations (design pass 2026-12-18, "lively"): springy pops,
 * a shake for a miss, sparkle bursts and a floating "+1". Short, and they stay
 * where you tapped. With Reduce Motion on, none of them run.
 */
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { amber, blue, coral, green } from "../constants";
import { Text } from "./Text";
import { useTheme } from "../context/ThemeContext";

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled().then((on) => (reduceMotion = on)).catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", (on) => (reduceMotion = on));

/** Whether the person asked the phone for less motion. */
export const prefersReducedMotion = () => reduceMotion;

/** A springy scale bump. `pop()` plays it; spread `style` on an Animated.View. */
export function usePop(peak = 1.15) {
  const [scale] = useState(() => new Animated.Value(1));
  const pop = (k = peak) => {
    if (reduceMotion) return;
    scale.stopAnimation();
    scale.setValue(1);
    Animated.sequence([
      Animated.timing(scale, { toValue: k, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]).start();
  };
  return { style: { transform: [{ scale }] }, pop };
}

/** Grows in from nothing with a little overshoot, once, when mounted. */
export function PopIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [scale] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, delay, useNativeDriver: true }).start();
  }, [scale, delay]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

/** A quick side-to-side shake for a miss. */
export function useShake(distance = 7) {
  const [x] = useState(() => new Animated.Value(0));
  const shake = () => {
    if (reduceMotion) return;
    x.setValue(0);
    const step = (to: number) => Animated.timing(x, { toValue: to, duration: 60, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    Animated.sequence([step(-distance), step(distance), step(-distance * 0.6), step(distance * 0.4), step(0)]).start();
  };
  return { style: { transform: [{ translateX: x }] }, shake };
}

const SPARK_COLORS = [amber[200], blue[500], green[600], coral[400], blue[200], green[200]];

/**
 * Sparkles that fly out from the middle of the parent each time `trigger`
 * goes up. Put it last inside a relatively positioned parent.
 */
export function Burst({ trigger, count = 10, distance = 60 }: { trigger: number; count?: number; distance?: number }) {
  const [shots, setShots] = useState<number[]>([]);
  const first = useRef(trigger);
  useEffect(() => {
    if (trigger === first.current || reduceMotion) return;
    setShots((s) => [...s.slice(-2), trigger]);
  }, [trigger]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shots.map((id) => (
        <Sparks key={id} count={count} distance={distance} onDone={() => setShots((s) => s.filter((x) => x !== id))} />
      ))}
    </View>
  );
}

function Sparks({ count, distance, onDone }: { count: number; distance: number; onDone: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  const [dirs] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const r = distance * (0.7 + Math.random() * 0.5);
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, color: SPARK_COLORS[i % SPARK_COLORS.length] };
    }),
  );
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={styles.center}>
      {dirs.map((d, i) => (
        <Animated.View
          key={i}
          style={[
            styles.spark,
            {
              backgroundColor: d.color,
              opacity: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, d.x] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, d.y] }) },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

/** "+1" that floats up and fades each time `trigger` goes up. */
export function FloatUp({ trigger, text = "+1", color }: { trigger: number; text?: string; color?: string }) {
  const { isDark } = useTheme();
  color ??= isDark ? green[200] : green[600];
  const [shots, setShots] = useState<number[]>([]);
  const first = useRef(trigger);
  useEffect(() => {
    if (trigger === first.current || reduceMotion) return;
    setShots((s) => [...s.slice(-2), trigger]);
  }, [trigger]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shots.map((id) => (
        <Floater key={id} text={text} color={color} onDone={() => setShots((s) => s.filter((x) => x !== id))} />
      ))}
    </View>
  );
}

function Floater({ text, color, onDone }: { text: string; color: string; onDone: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={styles.center}>
      <Animated.View
        style={{
          opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-10, -64] }) },
            { scale: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.15, 1] }) },
          ],
        }}
      >
        <Text variant="plain" style={[styles.float, { color }]}>{text}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  spark: { position: "absolute", width: 8, height: 8, borderRadius: 4 },
  float: { fontSize: 24, fontWeight: "900" },
});
