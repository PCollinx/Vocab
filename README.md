# WordWise

A cross-platform vocabulary app for iOS and Android. WordWise serves a fresh set of words every day — with definitions, examples, and spoken pronunciation — then helps them stick through quizzes, streaks, and daily reminders.

Built with React Native, Expo, TypeScript, and Firebase.

---

## Features

- **Daily word cards** — definitions, every meaning and part of speech, examples, synonyms and antonyms
- **Pronunciation** — on-device text-to-speech via `expo-speech`
- **Quizzes** — auto-generated multiple-choice questions from the words you've seen
- **Streaks & progress** — daily streaks, weekly activity, and words-learned stats
- **Categories** — 430+ curated words across 8 topics (Everyday, Academic, Literature, History, Science, Business, Arts, Technology)
- **Bookmarks** — save words to review later
- **Daily reminders** — scheduled local notifications
- **Accounts** — sign in with Google or email
- **Light & dark themes**

---

## Tech Stack

| Area | Tools |
| --- | --- |
| Framework | React Native 0.86, Expo SDK 57 (New Architecture), TypeScript |
| Navigation | Expo Router (file-based) |
| State | Zustand, persisted with AsyncStorage |
| Backend | Firebase Auth (Google Sign-In + email), Cloud Firestore |
| Data | [Free Dictionary API](https://dictionaryapi.dev/) behind a shared Firestore cache |
| UI | Reanimated (custom animated tab bar), Lottie, custom design system |
| Native | `expo-notifications`, `expo-speech`, `expo-image-picker` |
| Monitoring | Sentry |
| Release | EAS Build & EAS Submit |

---

## Architecture Highlights

### Shared word cache — resilient to API outages

The public dictionary API has real, observed outages. Word lookups go through three layers:

```
in-memory cache (this session)
  → shared Firestore cache (every user, every device)
    → live dictionary API ─ on success, written back to Firestore
      → bundled fallback definitions
```

The first user to request a word pays for the live lookup; everyone after gets it instantly from Firestore. There's no server and no Cloud Functions — clients read and write the cache directly on Firebase's free tier, and [`firestore.rules`](firestore.rules) enforces who can write and what shape an entry must have, so the cache can't be overwritten with junk. See [`src/services/wordCache.ts`](src/services/wordCache.ts).

[`scripts/backfillWordCache.cjs`](scripts/backfillWordCache.cjs) seeds the cache from the curated word list so it has full coverage from day one. It skips words that are already cached, so it's safe to re-run.

### Reliable loading on flaky networks

Batch word fetches run sequentially (iOS on the New Architecture cancels piled-up concurrent requests to the same host) under an overall time budget, so the daily-words screen never hangs — it shows whatever has loaded by the deadline, with bonus flashcards filling the wait.

---

## Project Structure

```
app/                     Expo Router screens
  (tabs)/                Home, Bookmarks, Progress, Profile
  category/[category]    Words by category
  auth.tsx, onboarding.tsx, quiz.tsx
src/
  components/            Shared UI (Text, Button, Card, AnimatedTabBar, ErrorBoundary…)
  constants/             Design tokens — colors, typography, spacing, theme
  context/               Theme provider (light/dark)
  data/                  Curated word list, fallback words, bonus flashcards
  services/              Dictionary API, Firestore word cache, Firebase, notifications, Sentry
  store/                 Zustand app store
  utils/                 Quiz generator
scripts/                 Firestore cache backfill scripts
plugins/                 Expo config plugin for Google Services
firestore.rules          Firestore security rules
```

More detail in [`docs/`](docs/): [API](docs/API.md) · [Components](docs/COMPONENTS.md) · [State](docs/STATE.md).

---

## Getting Started

The app uses native modules (Google Sign-In, notifications, Sentry), so it runs in a development build rather than Expo Go.

```bash
git clone https://github.com/PCollinx/Vocab.git
cd Vocab
npm install

npm run ios       # build & run on iOS simulator
npm run android   # build & run on Android emulator/device
```

To build an installable Android APK with EAS:

```bash
eas build -p android --profile preview
```

## Testing

```bash
npm run typecheck      # TypeScript (app + emulator tests)
npm run lint           # ESLint
npm test               # Jest unit tests (store, streaks, dates, quiz, dictionary parsing)
npm run test:firebase  # Firestore rules + cloud sync against the Firebase emulators (needs Java 21)
```

CI (`.github/workflows/ci.yml`) runs all four on every push and pull request.

End-to-end flows live in `.maestro/` and run with [Maestro](https://maestro.dev) on a development build:

```bash
# Terminal 1: emulators, needed for the account-sync flow
npx firebase emulators:start --project demo-wordwise --only auth,firestore
# Terminal 2: Metro pointed at the emulators
EXPO_PUBLIC_FIREBASE_EMULATOR=1 npx expo start --dev-client
# Terminal 3
npm run test:e2e       # or: maestro --device <simulator UDID> test .maestro
```

---

## Credits

- Definitions: [Free Dictionary API](https://dictionaryapi.dev/)
- Icons: [Ionicons](https://ionic.io/ionicons) via `@expo/vector-icons`
