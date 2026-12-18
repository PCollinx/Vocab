/**
 * Feedback for the moments that matter: a haptic and a sound together.
 * (Design pass 2026-12-18: the "wood" sound set and "lively" motion.)
 *
 * - learn:   a word learned (Home, word page, onboarding)
 * - correct / wrong: a quiz answer
 * - save:    saving a word (unsaving only taps)
 * - select:  settings choices
 * - page:    switching bottom tabs and Home's word tabs (a tap only, no sound)
 * - results: a quiz round finished
 * - goal:    the daily goal celebration
 *
 * Sounds are our own (scripts/sounds/synth.py), mix with other apps' audio,
 * stay quiet when the phone is on silent, and can be turned off in Profile.
 * Haptics follow the phone's own setting. Every call is fire-and-forget.
 */
import type * as HapticsModule from 'expo-haptics';
import type * as AudioModule from 'expo-audio';
import { useAppStore } from '../store/appStore';

// Both are native modules added after the first store builds. A build made
// before them (an old dev client, or a store build that an update reaches)
// would crash on import, so load them only if the build has them.
function optional<T>(load: () => T): T | null {
  try {
    return load();
  } catch {
    return null;
  }
}
/* eslint-disable @typescript-eslint/no-require-imports */
const Haptics = optional<typeof HapticsModule>(() => require('expo-haptics'));
const Audio = optional<typeof AudioModule>(() => require('expo-audio'));
/* eslint-enable @typescript-eslint/no-require-imports */

const SOURCES = {
  learn: require('../../assets/sounds/learn.wav'),
  correct: require('../../assets/sounds/correct.wav'),
  wrong: require('../../assets/sounds/wrong.wav'),
  save: require('../../assets/sounds/save.wav'),
  select: require('../../assets/sounds/select.wav'),
  results: require('../../assets/sounds/results.wav'),
  goal: require('../../assets/sounds/goal.wav'),
};
type Sound = keyof typeof SOURCES;

const quiet = () => {};
const players: Partial<Record<Sound, AudioModule.AudioPlayer>> = {};
let audioReady = false;

function player(name: Sound) {
  if (!Audio) return null;
  if (!audioReady) {
    audioReady = true;
    Audio.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(quiet);
  }
  return (players[name] ??= Audio.createAudioPlayer(SOURCES[name]));
}

function play(name: Sound) {
  if (!useAppStore.getState().soundEnabled) return;
  try {
    const p = player(name);
    if (!p) return;
    p.seekTo(0).catch(quiet);
    p.play();
  } catch {
    // No audio is never worth a crash.
  }
}

/** Load the players up front so the first sound isn't late. */
export function preloadSounds() {
  try {
    (Object.keys(SOURCES) as Sound[]).forEach(player);
  } catch {
    // Loaded on first use instead.
  }
}

const buzz = (fire: (h: typeof HapticsModule) => Promise<void>) => {
  if (!Haptics) return;
  try {
    fire(Haptics).catch(quiet);
  } catch {
    // No haptic engine.
  }
};
const success = () => buzz((h) => h.notificationAsync(h.NotificationFeedbackType.Success));

export const feedback = {
  learn: () => { success(); play('learn'); },
  correct: () => { success(); play('correct'); },
  wrong: () => { buzz((h) => h.notificationAsync(h.NotificationFeedbackType.Error)); play('wrong'); },
  save: (saving: boolean) => {
    buzz((h) => h.impactAsync(h.ImpactFeedbackStyle.Light));
    if (saving) play('save');
  },
  select: () => { buzz((h) => h.selectionAsync()); play('select'); },
  page: () => buzz((h) => h.selectionAsync()),
  results: () => { success(); play('results'); },
  goal: () => { success(); play('goal'); },
};
