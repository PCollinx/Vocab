/**
 * Feedback for the moments that matter: a haptic and a sound together.
 * (Design pass 2026-12-18: the "wood" sound set and "lively" motion.)
 *
 * - learn:   a word learned (Home, word page, onboarding)
 * - correct / wrong: a quiz answer
 * - save:    saving a word (unsaving only taps)
 * - select:  switching tabs, word tabs and settings choices
 * - results: a quiz round finished
 * - goal:    the daily goal celebration
 *
 * Sounds are our own (scripts/sounds/synth.py), mix with other apps' audio,
 * stay quiet when the phone is on silent, and can be turned off in Profile.
 * Haptics follow the phone's own setting. Every call is fire-and-forget.
 */
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useAppStore } from '../store/appStore';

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
const players: Partial<Record<Sound, AudioPlayer>> = {};
let audioReady = false;

function player(name: Sound) {
  if (!audioReady) {
    audioReady = true;
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(quiet);
  }
  return (players[name] ??= createAudioPlayer(SOURCES[name]));
}

function play(name: Sound) {
  if (!useAppStore.getState().soundEnabled) return;
  try {
    const p = player(name);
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

const success = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet);

export const feedback = {
  learn: () => { success(); play('learn'); },
  correct: () => { success(); play('correct'); },
  wrong: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(quiet); play('wrong'); },
  save: (saving: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet);
    if (saving) play('save');
  },
  select: () => { Haptics.selectionAsync().catch(quiet); play('select'); },
  results: () => { success(); play('results'); },
  goal: () => { success(); play('goal'); },
};
