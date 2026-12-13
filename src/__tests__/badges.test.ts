import { badges, nextWordBadge } from '../utils/badges';

const states = (words: number, streak: number) => badges(words, streak).map(b => `${b.id}:${b.state}:${b.current}`);

describe('badges', () => {
  it('starts with the first word in progress and later word badges locked', () => {
    expect(states(0, 0)).toEqual(['first-word:progress:0', 'streak-7:progress:0', 'words-50:locked:0', 'words-100:locked:0']);
  });

  it('shows progress only on the next word badge', () => {
    expect(states(47, 6)).toEqual(['first-word:earned:1', 'streak-7:progress:6', 'words-50:progress:47', 'words-100:locked:47']);
  });

  it('caps earned badges at their target', () => {
    expect(states(120, 30)).toEqual(['first-word:earned:1', 'streak-7:earned:7', 'words-50:earned:50', 'words-100:earned:100']);
  });

  it('names the next word badge to chase', () => {
    expect(nextWordBadge(0)?.id).toBe('first-word');
    expect(nextWordBadge(47)?.id).toBe('words-50');
    expect(nextWordBadge(100)).toBeNull();
  });
});
