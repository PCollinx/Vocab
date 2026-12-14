#!/usr/bin/env bash
# Publish a JS-only over-the-air update, then send its source maps to Sentry
# so crash reports from the update point at real source lines.
#
#   npm run update -- preview "Fix quiz score"
#   npm run update -- production "Fix quiz score"
#
# Only builds on the same channel AND the same runtime version (native
# fingerprint) receive it. Anything touching native code needs a new build.
set -euo pipefail

channel="${1:-}"
message="${2:-}"
if [[ "$channel" != "preview" && "$channel" != "production" ]] || [[ -z "$message" ]]; then
  echo "usage: npm run update -- <preview|production> \"message\"" >&2
  exit 1
fi

cd "$(dirname "$0")/.."

# The Sentry upload needs a token in the environment; fall back to the one in
# the local (gitignored) sentry.properties.
if [[ -z "${SENTRY_AUTH_TOKEN:-}" && -f sentry.properties ]]; then
  SENTRY_AUTH_TOKEN="$(sed -n 's/^auth\.token=//p' sentry.properties)"
  export SENTRY_AUTH_TOKEN
fi
if [[ -z "${SENTRY_AUTH_TOKEN:-}" ]]; then
  echo "SENTRY_AUTH_TOKEN is not set and sentry.properties has no auth.token" >&2
  exit 1
fi

rm -rf dist
npx eas-cli@latest update --channel "$channel" --environment "$channel" --message "$message"
npx sentry-expo-upload-sourcemaps dist
