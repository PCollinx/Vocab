/**
 * Bottom tab bar in the WordWise design language ("ledge pill", picked
 * 2026-12-13): a full-width bar where the active tab grows into a blue pill on
 * a ledge with its name, and inactive tabs show only their icon. Icons are
 * drawn for the app (TabIcons.tsx): outlined at rest, filled when active.
 */
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ledge, radius, tones } from "../constants/design";
import { fontFor } from "../constants/fonts";
import { TabIcon, TabIconName } from "./TabIcons";
import { feedback } from "../utils/feedback";

const TAB_CONFIG: { name: string; label: string; icon: TabIconName }[] = [
  { name: "index", label: "Home", icon: "today" },
  { name: "bookmarks", label: "Saved", icon: "saved" },
  { name: "progress", label: "Progress", icon: "progress" },
  { name: "profile", label: "Profile", icon: "profile" },
];

const PILL_HEIGHT = 48;
const ICON_SIZE = 26;
// The pill has a fixed height and sits in a row of four: labels grow a little.
const TAB_LABEL_MAX_SCALE = 1.2;

function TabPill({ label, focused, icon, barColor }: { label: string; focused: boolean; icon: TabIconName; barColor: string }) {
  const { colors } = useTheme();
  const grow = useRef(new Animated.Value(focused ? 1 : 0)).current;
  // The label's natural width, measured once from an invisible copy.
  const [labelW, setLabelW] = useState(0);

  useEffect(() => {
    Animated.timing(grow, {
      toValue: focused ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // animates width
    }).start();
  }, [focused, grow]);

  const labelWidth = grow.interpolate({ inputRange: [0, 1], outputRange: [0, labelW] });
  const labelStyle = [styles.pillLabel, { color: tones.action.text, fontFamily: fontFor("800") }];
  const action = tones.action;

  return (
    <View
      style={[
        styles.pillLedge,
        // Resting tabs are painted the bar's colour, never "transparent":
        // Android drops the corner radius when a view that started with no
        // background gets one later, which left the active pill square.
        { backgroundColor: focused ? action.ledge : barColor, paddingBottom: focused ? ledge.small : 0 },
      ]}
    >
      <View style={[styles.pillFace, { backgroundColor: focused ? action.face : barColor }]}>
        <TabIcon
          name={icon}
          filled={focused}
          size={ICON_SIZE}
          color={focused ? action.text : colors.textBody}
          detail={action.face}
        />
        <Animated.View style={{ width: labelWidth, opacity: grow, overflow: "hidden" }}>
          <Animated.Text numberOfLines={1} maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE} style={labelStyle}>
            {label}
          </Animated.Text>
        </Animated.View>
        <Animated.Text
          maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}
          style={[labelStyle, styles.measure]}
          onLayout={(e) => setLabelW(Math.ceil(e.nativeEvent.layout.width) + 7)}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {label}
        </Animated.Text>
      </View>
    </View>
  );
}

export function AnimatedTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const bottomPadding = Math.max(insets.bottom, Platform.OS === "android" ? 10 : 0);
  const barColor = isDark ? colors.surfaceElevated : colors.surface;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: barColor,
          borderTopColor: colors.border,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      {state.routes.map((route: any, index: number) => {
        const tab = TAB_CONFIG.find((t) => t.name === route.name);
        if (!tab) return null;
        const isFocused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) {
            feedback.select();
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            testID={`tab-${tab.name}`}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isFocused }}
            style={({ pressed }) => [styles.tab, pressed && !isFocused && styles.pressed]}
          >
            <TabPill label={tab.label} focused={isFocused} icon={tab.icon} barColor={barColor} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-start",
    paddingTop: 10,
    paddingHorizontal: 10,
    borderTopWidth: 2,
  },
  tab: {
    minWidth: 56,
    height: PILL_HEIGHT + ledge.small,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  pillLedge: { borderRadius: radius.tile },
  pillFace: {
    height: PILL_HEIGHT,
    borderRadius: radius.tile,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  pillLabel: { fontSize: 15, marginLeft: 7 },
  measure: { position: "absolute", opacity: 0, left: 0, top: 0 },
  pressed: { opacity: 0.6 },
});
