import { generateQuizQuestions } from '../utils/quizGenerator';
import { Word } from '../types';

const word = (w: string, synonyms: string[] = []): Word => ({
  id: `${w}-everyday`, word: w, partOfSpeech: 'noun', pronunciation: '',
  definition: `definition of ${w}`, synonyms, antonyms: [], category: 'everyday', difficulty: 'easy',
});

const words = [word('alpha', ['first']), word('beta', ['second']), word('gamma'), word('delta', ['fourth']), word('epsilon')];

describe('generateQuizQuestions', () => {
  it('makes one question per word', () => {
    const qs = generateQuizQuestions(words);
    expect(qs).toHaveLength(words.length);
    expect(new Set(qs.map(q => q.word.id)).size).toBe(words.length);
  });

  it('always includes the correct answer exactly once among unique options', () => {
    for (let run = 0; run < 50; run++) {
      for (const q of generateQuizQuestions(words)) {
        expect(q.options.filter(o => o === q.correctAnswer)).toHaveLength(1);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options).toHaveLength(4);
        q.options.forEach(o => expect(o).toBeTruthy());
      }
    }
  });

  it('only asks synonym questions for words that have synonyms', () => {
    for (let run = 0; run < 50; run++) {
      for (const q of generateQuizQuestions(words)) {
        if (q.type === 'match-synonym') expect(q.word.synonyms).toContain(q.correctAnswer);
        else expect(q.correctAnswer).toBe(q.word.definition);
      }
    }
  });
});
