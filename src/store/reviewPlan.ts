/**
 * Keeps the review schedule tidy (see utils/spacedRepetition planReviews):
 * gives unscheduled words a day, and keeps any one day at or under the cap.
 * Runs once the store has loaded, whenever the learned words change (a sync
 * can bring in words from an older app version), and when the app comes
 * back to the front on a new day.
 */
import { AppState as RNAppState } from 'react-native';
import { useAppStore } from './appStore';
import { localDateKey } from '../utils/date';
import { planReviews } from '../utils/spacedRepetition';

function tidy() {
  const { learnedWords } = useAppStore.getState();
  const planned = planReviews(learnedWords, localDateKey());
  if (planned !== learnedWords) useAppStore.setState({ learnedWords: planned });
}

export function startReviewPlanning(): () => void {
  tidy();
  let lastDay = localDateKey();
  const unsubscribe = useAppStore.subscribe((state, prev) => {
    if (state.learnedWords !== prev.learnedWords) tidy();
  });
  const appState = RNAppState.addEventListener('change', (next) => {
    if (next !== 'active') return;
    const today = localDateKey();
    if (today !== lastDay) {
      lastDay = today;
      tidy();
    }
  });
  return () => {
    unsubscribe();
    appState.remove();
  };
}
