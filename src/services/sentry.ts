import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";

const DSN =
  "https://c3cf8a0cb02c7ab184422cfd4e35451e@o4511508098318336.ingest.de.sentry.io/4511508114440272";

export function initSentry() {
  Sentry.init({
    dsn: DSN,
    enabled: !__DEV__,
    tracesSampleRate: 0.2,
    // The EAS build profile's channel: production, preview or development.
    // Store builds that predate channels have none and are production.
    environment: Updates.channel || "production",
  });
}

export { Sentry };
