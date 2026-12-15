/**
 * Dev builds only: wordwise:///dev/crash throws while rendering, to show the
 * crash screen (src/components/ErrorBoundary.tsx). Release builds just go to
 * Home.
 */
import { Redirect } from "expo-router";

export default function Crash(): never | React.JSX.Element {
  if (!__DEV__) return <Redirect href="/(tabs)" />;
  throw new Error("Test crash from /dev/crash");
}
