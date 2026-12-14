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
| Data | Bundled word pack built from the [Free Dictionary API](https://dictionaryapi.dev/) (Wiktionary) |
| UI | Reanimated (custom animated tab bar), Lottie, custom design system |
| Native | `expo-notifications`, `expo-speech`, `expo-image-picker` |
| Monitoring | Sentry |
| Release | EAS Build & EAS Submit |

---

## Architecture Highlights

### Bundled word pack — works offline

Every word the app suggests (daily words, quizzes, categories, word of the day) ships inside the app with its full dictionary entry, so those screens work offline and never wait on the network. Word lookups go through:

```
in-memory cache (this session)
  → bundled word pack (~3,000 curated words)
    → live dictionary API (searches for any other word)
      → bundled fallback definitions
```

The list lives in [`scripts/wordpack/words.txt`](scripts/wordpack/words.txt), grouped by category and difficulty. [`scripts/buildWordPack.cjs`](scripts/buildWordPack.cjs) fetches each word once from the dictionary API, leaves out words whose main definition is unusable (obsolete senses, "plural of …"), and writes `src/data/wordPack/`. [`scripts/wordpack/report.md`](scripts/wordpack/report.md) lists the counts and every word left out. To add words, edit the list, run `node scripts/buildWordPack.cjs`, and ship the result with an EAS Update.

Definitions come from Wiktionary through [dictionaryapi.dev](https://dictionaryapi.dev) and are licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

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
  data/                  Word pack, curated word list, fallback words, bonus flashcards
  services/              Dictionary API, Firebase, notifications, Sentry
  store/                 Zustand app store
  utils/                 Quiz generator
scripts/                 Word pack builder and its word list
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
npm run test:e2e       # Android, or: maestro --device <emulator id> test .maestro
# iOS simulator: the app ID differs on iOS, so pass it in
maestro --device <simulator UDID> test -e APP_ID=com.collinspaul.wordwise --exclude-tags android .maestro
```

---

## Credits

- Definitions: [Free Dictionary API](https://dictionaryapi.dev/)
- Icons: [Ionicons](https://ionic.io/ionicons) via `@expo/vector-icons`
