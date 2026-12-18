/**
 * Quiz (design pass 2026-12-13, option A "word on stage"): the word sits in
 * the blue hero like Home, one tap answers, and the result slides up as a
 * sheet over the footer so nothing above it moves. The results screen lists
 * the round's words and offers to practise the ones you missed.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Chip, Container, HeroCard, LedgeButton, RoundButton, SectionLabel, SpeakerButton, Text } from '../src/components';
import { amber } from '../src/constants';
import { headwordSize, heroText, ledge, radius, tones, type } from '../src/constants/design';
import { useTheme } from '../src/context/ThemeContext';
import { useAppStore } from '../src/store/appStore';
import { announce } from '../src/utils/announce';
import { feedback } from '../src/utils/feedback';
import { Burst, prefersReducedMotion, usePop, useShake } from '../src/components/Motion';
import { localDateKey } from '../src/utils/date';
import { QuizQuestion, QuizScope, WordProgress } from '../src/types';
import { daysUntilReview, nextReviewDay, reviewLabel } from '../src/utils/spacedRepetition';

/** Space kept free under the options for the result sheet. */
const SHEET_SPACE = 200;

export default function QuizScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { scope } = useLocalSearchParams<{ scope?: QuizScope }>();
  const { currentQuiz, startQuiz, answerQuestion, nextQuestion, endQuiz, learnedWords } = useAppStore();

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [sheet] = useState(() => new Animated.Value(0)); // 0 hidden, 1 shown

  // Start a quiz unless one is already running. State changes only after the
  // promise settles, so the effect never sets state synchronously.
  const loadQuiz = useCallback(() => {
    if (useAppStore.getState().currentQuiz) {
      return Promise.resolve().then(() => setIsLoading(false));
    }
    return startQuiz(scope)
      .then((quiz) => setHasError(!quiz))
      .catch(() => setHasError(true))
      .finally(() => setIsLoading(false));
  }, [startQuiz, scope]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const retry = () => {
    setIsLoading(true);
    setHasError(false);
    loadQuiz();
  };

  const question = currentQuiz && !currentQuiz.isComplete ? currentQuiz.questions[currentQuiz.currentIndex] : null;
  const answered = question?.userAnswer !== undefined;

  // The run of right answers bumps as it grows.
  const runNow = currentQuiz ? correctInARow(currentQuiz.questions) : 0;
  const runPop = usePop(1.3);
  const lastRun = useRef(runNow);
  useEffect(() => {
    if (runNow >= 2 && runNow > lastRun.current) runPop.pop();
    lastRun.current = runNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runNow]);

  useEffect(() => {
    Animated.timing(sheet, {
      toValue: answered ? 1 : 0,
      duration: answered ? 260 : 0,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [answered, sheet]);

  // The result sheet slides in away from the screen reader's focus: read it
  // out (from the screen on top only; a link can stack a second quiz).
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!answered || !question || !currentQuiz || !isFocused) return;
    const line = feedbackLine(question, currentQuiz.fromLearned ? learnedOn(learnedWords, question) : null);
    announce(`${question.isCorrect ? 'Nailed it!' : 'Not quite.'} ${line}`);
    // Only when an answer lands, not when the stored words change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered, question?.word.id]);

  const handleFinish = () => {
    router.back();
    endQuiz();
  };

  if (isLoading || (!currentQuiz && !hasError)) {
    return (
      <Container>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="plain" style={[type.body, styles.centerText, { color: colors.textBody }]}>Getting your words ready…</Text>
        </View>
      </Container>
    );
  }

  if (hasError || !currentQuiz) {
    return (
      <Container>
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textMuted} />
          <Text variant="plain" style={[type.cardTitle, styles.centerText, { color: colors.textHeading }]}>Couldn’t load the quiz</Text>
          <Text variant="plain" style={[type.body, styles.centerText, { color: colors.textBody }]}>Check your connection and try again.</Text>
          <LedgeButton title="Try again" onPress={retry} style={styles.retry} />
          <LedgeButton title="Close" tone="neutral" onPress={handleFinish} style={styles.retry} />
        </View>
      </Container>
    );
  }

  if (currentQuiz.isComplete || !question) {
    const missed = currentQuiz.questions.filter((q) => q.isCorrect === false).map((q) => q.word);
    return (
      <Results
        reviews={currentQuiz.fromLearned ? learnedWords : null}
        score={currentQuiz.score}
        total={currentQuiz.totalQuestions}
        questions={currentQuiz.questions}
        // A fresh `from` param keeps this a new page even when the same word's
        // page is already further back (the goal path opens the quiz from one).
        onOpen={(word) => router.push({ pathname: '/word/[word]', params: { word: word.toLowerCase(), from: 'quiz' } })}
        onPractiseMissed={
          missed.length > 0
            ? () => {
                endQuiz();
                startQuiz(scope, missed);
              }
            : undefined
        }
        onDone={handleFinish}
      />
    );
  }

  const index = currentQuiz.currentIndex;
  const isLast = index + 1 === currentQuiz.totalQuestions;
  const run = correctInARow(currentQuiz.questions);
  const source =
    scope === 'saved' ? 'Saved words'
    : scope === 'reminders' ? 'Words from reminders'
    : currentQuiz.fromLearned ? 'From your words' : 'Quick quiz';
  const prompt = question.type === 'match-synonym' ? 'Which word means the same?' : 'What does it mean?';
  const right = question.isCorrect === true;

  return (
    <Container padded={false}>
      <View style={styles.screen}>
        {/* Close, progress and the run of right answers */}
        <View style={styles.header}>
          <RoundButton icon="close" label="Close quiz" onPress={handleFinish} />
          <View style={styles.segments} accessible accessibilityLabel={`Question ${index + 1} of ${currentQuiz.totalQuestions}`}>
            {currentQuiz.questions.map((q, i) => {
              const t =
                q.isCorrect === true ? tones.success
                : q.isCorrect === false ? tones.wrong
                : i === index ? tones.action
                : null;
              return (
                <View key={q.id} style={[styles.segment, { backgroundColor: t ? t.ledge : colors.border }]}>
                  <View style={[styles.segmentFace, { backgroundColor: t ? t.face : colors.border }]} />
                </View>
              );
            })}
          </View>
          <Animated.View style={[styles.run, runPop.style]}>
            {run >= 2 && (
              <Chip
                tone="reward"
                label={String(run)}
                accessibilityLabel={`${run} right in a row`}
                icon={<Ionicons name="flame" size={14} color={amber[200]} />}
              />
            )}
          </Animated.View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.body, { paddingBottom: SHEET_SPACE + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          {/* The word, on stage */}
          <HeroCard style={styles.heroFace}>
            <Text variant="plain" style={[type.label, styles.eyebrow]}>
              {source} · {index + 1} of {currentQuiz.totalQuestions}
            </Text>
            <View style={styles.heroTop}>
              <Text
                variant="plain"
                style={[type.headword, styles.white, styles.flex, headwordSize(question.word.word)]} maxFontSizeMultiplier={1}
                numberOfLines={1}
                accessibilityRole="header"
              >
                {question.word.word}
              </Text>
              <SpeakerButton word={question.word.word} />
            </View>
            <View style={styles.promptRow}>
              {!!question.word.partOfSpeech && <Chip label={question.word.partOfSpeech} tone="onHero" />}
              <Text variant="plain" style={[styles.prompt, styles.white]}>{prompt}</Text>
            </View>
          </HeroCard>

          {/* One tap answers */}
          <View style={styles.options} accessibilityRole="radiogroup">
            {question.options.map((option, i) => (
              <Option
                key={option}
                testID={`quiz-option-${i}`}
                text={option}
                chosen={option === question.userAnswer}
                state={
                  !answered ? 'idle'
                  : option === question.correctAnswer ? 'right'
                  : option === question.userAnswer ? 'wrong'
                  : 'dim'
                }
                onPress={() => {
                  if (option === question.correctAnswer) feedback.correct();
                  else feedback.wrong();
                  answerQuestion(option);
                }}
              />
            ))}
          </View>

          {!answered && (
            <Text variant="plain" style={[styles.hint, { color: colors.textBody }]}>
              Tap the {question.type === 'match-synonym' ? 'word' : 'meaning'} you think is right
            </Text>
          )}
        </ScrollView>

        {/* Result sheet: slides over the footer, nothing above moves */}
        <Animated.View
          pointerEvents={answered ? 'auto' : 'none'}
          style={[
            styles.sheet,
            {
              backgroundColor: right ? colors.correctLight : colors.wrongLight,
              paddingBottom: insets.bottom + 16,
              opacity: sheet,
              transform: [{ translateY: sheet.interpolate({ inputRange: [0, 1], outputRange: [SHEET_SPACE, 0] }) }],
            },
          ]}
        >
          {answered && (
            <>
              <View style={styles.sheetTop}>
                <View style={[styles.sheetIcon, { backgroundColor: right ? tones.success.face : tones.wrong.face }]}>
                  <Ionicons name={right ? 'checkmark' : 'close'} size={22} color="#FFFFFF" />
                </View>
                <View style={styles.flex}>
                  <Text variant="plain" style={[type.cardTitle, { color: right ? colors.correctLightText : colors.wrongLightText }]}>
                    {right ? 'Nailed it!' : 'Not quite'}
                  </Text>
                  <Text variant="plain" style={[styles.sheetLine, { color: right ? colors.correctLightText : colors.wrongLightText }]}>
                    {feedbackLine(question, currentQuiz.fromLearned ? learnedOn(learnedWords, question) : null)}
                  </Text>
                </View>
              </View>
              <LedgeButton
                title={isLast ? 'See results' : 'Continue'}
                tone={right ? 'success' : 'wrong'}
                onPress={nextQuestion}
                testID="quiz-continue"
              />
            </>
          )}
        </Animated.View>
      </View>
    </Container>
  );
}

type OptionState = 'idle' | 'right' | 'wrong' | 'dim';

function Option({ text, state, chosen, onPress, testID }: { text: string; state: OptionState; chosen: boolean; onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  // Your answer reacts: a pop and sparkles when right, a shake when wrong.
  const { style: popStyle, pop } = usePop(1.05);
  const { style: shakeStyle, shake } = useShake(7);
  // Sparkles fire when this becomes the chosen right answer.
  const sparkle = chosen && state === 'right' ? 1 : 0;
  useEffect(() => {
    if (!chosen) return;
    if (state === 'right') pop();
    else if (state === 'wrong') shake();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, chosen]);
  const look = {
    idle: { face: colors.surface, ledge: colors.border, ink: colors.textHeading, border: 'transparent' },
    dim: { face: colors.surface, ledge: colors.border, ink: colors.textMuted, border: 'transparent' },
    right: { face: colors.correctLight, ledge: tones.success.face, ink: colors.correctLightText, border: tones.success.face },
    wrong: { face: colors.wrongLight, ledge: tones.wrong.face, ink: colors.wrongLightText, border: tones.wrong.face },
  }[state];
  const label = state === 'right' ? `${text}. Right answer` : state === 'wrong' ? `${text}. Your answer, wrong` : text;

  return (
    <Pressable
      onPress={onPress}
      disabled={state !== 'idle'}
      accessibilityRole="radio"
      accessibilityState={{ selected: state === 'right' || state === 'wrong', disabled: state !== 'idle' }}
      accessibilityLabel={label}
      testID={testID}
    >
      {({ pressed }) => (
        <Animated.View style={chosen && state === 'wrong' ? shakeStyle : popStyle}>
        <View style={[styles.optionLedge, { backgroundColor: look.ledge, paddingBottom: pressed ? 1 : ledge.button, marginTop: pressed ? ledge.button - 1 : 0 }]}>
          <View style={[styles.optionFace, { backgroundColor: look.face, borderColor: look.border }]}>
            <Text variant="plain" style={[styles.optionText, { color: look.ink }]}>{text}</Text>
            {(state === 'right' || state === 'wrong') && (
              <View style={[styles.optionMark, { backgroundColor: look.border }]}>
                <Ionicons name={state === 'right' ? 'checkmark' : 'close'} size={15} color="#FFFFFF" />
              </View>
            )}
          </View>
        </View>
          <Burst trigger={sparkle} count={12} distance={90} />
        </Animated.View>
      )}
    </Pressable>
  );
}

function Results({
  reviews, score, total, questions, onOpen, onPractiseMissed, onDone,
}: {
  /** The learned words, when this round moved their review schedule. */
  reviews: WordProgress[] | null;
  score: number;
  total: number;
  questions: QuizQuestion[];
  onOpen: (word: string) => void;
  onPractiseMissed?: () => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pct = total ? score / total : 0;
  const title = pct === 1 ? 'Perfect round!' : pct >= 0.8 ? 'Strong round!' : pct >= 0.6 ? 'Good practice' : 'Keep at it';
  const best = bestRun(questions);
  const missedCount = questions.filter((q) => q.isCorrect === false).length;
  const today = localDateKey();
  const progressOf = (q: QuizQuestion) => reviews?.find((w) => w.wordId === q.word.word.toLowerCase());
  const next = reviews ? nextReviewDay(reviews, today) : null;

  // The score counts up to the result, then pops with sparkles.
  const [shown, setShown] = useState(prefersReducedMotion() ? score : 0);
  const [sparkle, setSparkle] = useState(0);
  const scorePop = usePop(1.2);
  useEffect(() => {
    feedback.results();
    if (prefersReducedMotion()) return;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setShown(n);
      if (n < score) {
        n += 1;
        timer = setTimeout(tick, 140);
      } else {
        scorePop.pop();
        if (score > 0) setSparkle(1);
      }
    };
    timer = setTimeout(tick, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Container padded={false}>
      <View style={styles.screen}>
        <View style={[styles.header, styles.resultsHeader]}>
          <RoundButton icon="close" label="Close results" onPress={onDone} />
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <HeroCard style={styles.resultHero}>
            <Animated.View style={scorePop.style}>
              <Text variant="plain" style={[styles.score, styles.white]} accessibilityLabel={`You scored ${score} out of ${total}`} testID="quiz-score">
                {shown}/{total}
              </Text>
              <Burst trigger={sparkle} count={14} distance={110} />
            </Animated.View>
            <Text variant="plain" style={[type.cardTitle, styles.white]} accessibilityRole="header">{title}</Text>
            {next && (
              <Text variant="plain" style={styles.nextReview}>
                Next review: {next.inDays === 1 ? 'tomorrow' : `in ${next.inDays} days`}, {next.count} {next.count === 1 ? 'word' : 'words'}
              </Text>
            )}
            {best >= 2 && (
              <Chip
                tone="difficulty"
                label={`Best run: ${best} in a row`}
                icon={<Ionicons name="flame" size={15} color={amber[400]} />}
              />
            )}
          </HeroCard>

          <SectionLabel>{reviews ? 'When each word comes back' : 'This round'}</SectionLabel>
          <View style={[styles.list, { backgroundColor: colors.surface }]}>
            {questions.map((q, i) => {
              const ok = q.isCorrect === true;
              const p = progressOf(q);
              const when = p?.nextReview ? reviewLabel(p, today) : null;
              return (
                <Pressable
                  key={q.id}
                  onPress={() => onOpen(q.word.word)}
                  accessibilityRole="button"
                  accessibilityLabel={`${q.word.word}, ${ok ? 'right' : 'missed'}${when ? `, back ${when.toLowerCase()}` : ''}. Open word`}
                  style={({ pressed }) => [styles.listRow, i > 0 && { borderTopWidth: 1.5, borderTopColor: colors.border }, pressed && styles.pressed]}
                >
                  <View style={[styles.listMark, { backgroundColor: ok ? tones.success.face : tones.wrong.face }]}>
                    <Ionicons name={ok ? 'checkmark' : 'close'} size={14} color="#FFFFFF" />
                  </View>
                  <Text variant="plain" style={[styles.listWord, { color: colors.textHeading }]} numberOfLines={1}>{q.word.word}</Text>
                  {when ? (
                    <Chip tone={ok ? 'correct' : 'wrong'} label={when} />
                  ) : (
                    !ok && <Text variant="plain" style={[styles.listMeta, { color: colors.wrongLightText }]}>Missed</Text>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <View style={[styles.resultActions, { paddingBottom: insets.bottom + 16 }]}>
          {onPractiseMissed && (
            <LedgeButton
              title={`Practise the ${missedCount === 1 ? 'one' : missedCount} you missed`}
              tone="reward"
              onPress={onPractiseMissed}
              testID="quiz-practise-missed"
            />
          )}
          <LedgeButton title="Done" onPress={onDone} testID="quiz-done" />
        </View>
      </View>
    </Container>
  );
}

/** Correct answers in a row, counting back from the latest answered question. */
function correctInARow(questions: QuizQuestion[]) {
  let run = 0;
  for (const q of questions) {
    if (q.isCorrect === undefined) break;
    run = q.isCorrect ? run + 1 : 0;
  }
  return run;
}

/** The longest run of right answers in the round. */
function bestRun(questions: QuizQuestion[]) {
  let run = 0;
  let best = 0;
  for (const q of questions) {
    run = q.isCorrect ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** The person's progress on a quiz word, if it's one of their learned words. */
function learnedOn(learned: WordProgress[], q: QuizQuestion) {
  return learned.find(w => w.wordId === q.word.word.toLowerCase()) ?? null;
}

function feedbackLine(q: QuizQuestion, progress: WordProgress | null) {
  const again = progress?.nextReview ? ` It comes back ${reviewLabel(progress).toLowerCase()}.` : ' You’ll see it again soon.';
  if (!q.isCorrect) {
    return q.type === 'match-synonym'
      ? `“${q.word.word}” means much the same as “${q.correctAnswer}”.${again}`
      : `“${q.word.word}” means: ${q.word.definition}${again}`;
  }
  if (!progress) return 'Another word for your collection.';
  const learnedDate = new Date(progress.lastReviewed);
  const when = localDateKey(learnedDate) === localDateKey()
    ? 'You learned this today.'
    : `You learned this on ${learnedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}.`;
  const d = progress.nextReview ? daysUntilReview(progress) : 0;
  return d > 1 ? `${when} It’s sticking: next review in ${d} days.` : `${when} It’s sticking.`;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1 },
  white: { color: '#FFFFFF' },
  pressed: { opacity: 0.75 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 8 },
  centerText: { textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: 8 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  resultsHeader: { justifyContent: 'flex-end' },
  segments: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  segmentFace: { height: 9, borderRadius: 6 },
  run: { width: 56, alignItems: 'flex-end' },

  body: { paddingHorizontal: 16, gap: 14 },
  heroFace: { padding: 18, gap: 8 },
  eyebrow: { color: heroText.muted, textTransform: 'uppercase' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  prompt: { fontSize: 17, fontWeight: '800' },

  options: { gap: 10 },
  optionLedge: { borderRadius: radius.button },
  optionFace: {
    minHeight: 60, borderRadius: radius.button, borderWidth: 2, paddingHorizontal: 16, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  optionText: { flex: 1, fontSize: 17, lineHeight: 23, fontWeight: '700' },
  optionMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  hint: { textAlign: 'center', fontSize: 15, fontWeight: '700' },

  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 18, paddingHorizontal: 16, gap: 14,
    borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero,
  },
  sheetTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sheetLine: { fontSize: 15, lineHeight: 20, fontWeight: '600' },

  resultHero: { padding: 22, alignItems: 'center', gap: 6 },
  score: { fontSize: 56, lineHeight: 66, fontWeight: '900' },
  nextReview: { color: heroText.muted, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  list: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 2, marginTop: -6 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  listMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  listWord: { flex: 1, fontSize: 17, fontWeight: '800' },
  listMeta: { fontSize: 13, fontWeight: '800' },
  resultActions: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
});
