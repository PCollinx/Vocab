/**
 * Badges on the Profile screen. Word badges unlock one after another: only
 * the next one shows progress, later ones stay locked. The streak badge
 * counts your best streak.
 */
export type BadgeState = 'earned' | 'progress' | 'locked';

export interface Badge {
  id: string;
  label: string;
  /** Short text inside the badge. */
  mark: string;
  state: BadgeState;
  current: number;
  target: number;
}

const WORD_BADGES = [
  { id: 'first-word', label: 'First word', mark: '1', target: 1 },
  { id: 'words-50', label: '50 words', mark: '50', target: 50 },
  { id: 'words-100', label: '100 words', mark: '100', target: 100 },
];
const STREAK_TARGET = 7;

export function badges(totalWords: number, longestStreak: number): Badge[] {
  let nextFound = false;
  const words: Badge[] = WORD_BADGES.map(b => {
    if (totalWords >= b.target) return { ...b, state: 'earned', current: b.target };
    const state: BadgeState = nextFound ? 'locked' : 'progress';
    nextFound = true;
    return { ...b, state, current: totalWords };
  });
  const streak: Badge = {
    id: 'streak-7',
    label: '7-day streak',
    mark: '7',
    state: longestStreak >= STREAK_TARGET ? 'earned' : 'progress',
    current: Math.min(longestStreak, STREAK_TARGET),
    target: STREAK_TARGET,
  };
  return [words[0], streak, words[1], words[2]];
}

/** The word badge to chase next, or null once all are earned. */
export function nextWordBadge(totalWords: number): Badge | null {
  return badges(totalWords, 0).find(b => b.id !== 'streak-7' && b.state === 'progress') ?? null;
}
