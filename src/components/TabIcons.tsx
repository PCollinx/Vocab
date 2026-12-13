/**
 * Tab bar icons drawn for WordWise (option A, picked 2026-12-13): an open
 * book for today's words, a bookmark, a streak flame and a smiling face.
 * Each tab keeps one drawing: outlined at rest, filled when active, with
 * details (book spine, inner flame, face) cut out in the pill's colour.
 * Stroke weight matches Nunito 800 at tab-bar size.
 */
import React from "react";
import Svg, { Circle, Path } from "react-native-svg";

export type TabIconName = "today" | "saved" | "progress" | "profile";

interface Props {
  name: TabIconName;
  /** Filled (active) or outlined (resting). */
  filled: boolean;
  /** Outline and fill colour. */
  color: string;
  /** Colour of the details drawn on a filled icon: the pill behind it. */
  detail: string;
  size?: number;
}

const STROKE = 2.4;
const line = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

const BOOK = "M12 6.6C10 4.9 6.8 4.4 3.5 5.1v13.6c3.3-.7 6.5-.2 8.5 1.5 2-1.7 5.2-2.2 8.5-1.5V5.1c-3.3-.7-6.5-.2-8.5 1.5z";
const BOOKMARK = "M7 3.5h10A1.5 1.5 0 0 1 18.5 5v15.1a.6.6 0 0 1-.95.5L12 16.8l-5.55 3.8a.6.6 0 0 1-.95-.5V5A1.5 1.5 0 0 1 7 3.5z";
const FLAME = "M12 2.4c1 3.3 6.3 5.4 6.3 11a6.3 6.3 0 0 1-12.6 0c0-2.7 1.3-4.6 2.6-5.6.2 2.1 1.2 3.2 2.5 3.4-.5-3.4.2-6.3 1.2-8.8z";
const FLAME_CORE = "M12 13c1.1 1.2 2.1 2.2 2.1 3.7a2.1 2.1 0 0 1-4.2 0c0-1.4 1-2.5 2.1-3.7z";
const SMILE = "M8.8 14.1c1.8 2.1 4.6 2.1 6.4 0";

export function TabIcon({ name, filled, color, detail, size = 26 }: Props) {
  const fill = filled ? color : "none";
  const ink = filled ? detail : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "today" && (
        <>
          <Path d={BOOK} fill={fill} stroke={color} strokeWidth={STROKE} {...line} />
          <Path d={filled ? "M12 7v12.4" : "M12 6.8v13"} stroke={ink} strokeWidth={filled ? 2.2 : STROKE} {...line} />
        </>
      )}
      {name === "saved" && <Path d={BOOKMARK} fill={fill} stroke={color} strokeWidth={STROKE} {...line} />}
      {name === "progress" && (
        <>
          <Path d={FLAME} fill={fill} stroke={color} strokeWidth={STROKE} {...line} />
          {filled && <Path d={FLAME_CORE} fill={detail} />}
        </>
      )}
      {name === "profile" && (
        <>
          <Circle cx={12} cy={12} r={8.8} fill={fill} stroke={color} strokeWidth={STROKE} />
          <Circle cx={9.2} cy={10.4} r={1.25} fill={ink} />
          <Circle cx={14.8} cy={10.4} r={1.25} fill={ink} />
          <Path d={SMILE} stroke={ink} strokeWidth={2} {...line} />
        </>
      )}
    </Svg>
  );
}
