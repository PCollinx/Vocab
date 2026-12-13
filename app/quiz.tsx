import { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Container, Text, Button } from '../src/components';
import { amber, spacing, borderRadius } from '../src/constants';
import { useTheme } from '../src/context/ThemeContext';
import { useAppStore } from '../src/store/appStore';
import { localDateKey } from '../src/utils/date';
import { QuizQuestion, QuizScope } from '../src/types';

export default function QuizScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { scope } = useLocalSearchParams<{ scope?: QuizScope }>();
  const { currentQuiz, startQuiz, answerQuestion, nextQuestion, endQuiz, learnedWords } = useAppStore();

  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const initQuiz = async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      if (!currentQuiz) {
        const quiz = await startQuiz(scope);
        if (!quiz) throw new Error('Quiz failed to start');
      }
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    initQuiz();
  }, []);

  const handleSelectAnswer = (answer: string) => {
    if (showResult) return;
    setSelectedAnswer(answer);
  };

  const handleSubmitAnswer = () => {
    if (!selectedAnswer) return;
    answerQuestion(selectedAnswer);
    setShowResult(true);
  };

  const handleNext = () => {
    setSelectedAnswer(null);
    setShowResult(false);
    nextQuestion();
  };

  const handleFinish = () => {
    router.back();
    endQuiz();
  };

  if (isLoading || (!currentQuiz && !hasError)) {
    return (
      <Container>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="body" color="muted" style={{ marginTop: spacing[4] }}>
            Loading quiz...
          </Text>
        </View>
      </Container>
    );
  }

  if (hasError || !currentQuiz) {
    return (
      <Container>
        <View style={styles.loadingContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textMuted} />
          <Text variant="h4" color="heading" style={{ marginTop: spacing[3] }}>
            Could not load quiz
          </Text>
          <Text variant="body" color="muted" style={{ marginTop: spacing[2], textAlign: 'center' }}>
            Check your connection and try again.
          </Text>
          <TouchableOpacity
            onPress={initQuiz}
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.8}
          >
            <Text variant="button" color="white">Try Again</Text>
          </TouchableOpacity>
        </View>
      </Container>
    );
  }

  const currentQuestion = currentQuiz.questions[currentQuiz.currentIndex];
  const isComplete = currentQuiz.isComplete;
  const inARow = correctInARow(currentQuiz.questions);

  if (isComplete) {
    const percentage = Math.round((currentQuiz.score / currentQuiz.totalQuestions) * 100);
    const getMessage = () => {
      if (percentage >= 80) return { emoji: 'trophy', text: 'Excellent!', color: colors.correct };
      if (percentage >= 60) return { emoji: 'thumbs-up', text: 'Good job!', color: colors.streak };
      return { emoji: 'fitness', text: 'Keep practicing!', color: colors.accent };
    };
    const result = getMessage();

    return (
      <Container>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleFinish} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.textHeading} />
          </TouchableOpacity>
          <Text variant="h4" color="heading">Quiz Complete</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.resultContainer}>
          <View style={[styles.resultIcon, { backgroundColor: result.color + '20' }]}>
            <Ionicons name={result.emoji as any} size={60} color={result.color} />
          </View>
          <Text variant="h2" color="heading" style={styles.resultTitle}>{result.text}</Text>
          <Text variant="bodyLarge" color="muted" style={styles.resultSubtitle}>You scored</Text>
          <View style={styles.scoreContainer}>
            <Text variant="h1" style={{ color: result.color, fontSize: 48 }}>{currentQuiz.score}</Text>
            <Text variant="h3" color="muted">/{currentQuiz.totalQuestions}</Text>
          </View>
          <Text variant="body" color="muted">{percentage}% correct</Text>

          <View style={styles.resultActions}>
            <Button
              title="Try Again"
              onPress={() => { endQuiz(); startQuiz(scope); setSelectedAnswer(null); setShowResult(false); }}
              variant="outline"
              fullWidth
              style={styles.resultBtn}
            />
            <Button title="Done" onPress={handleFinish} variant="primary" fullWidth />
          </View>
        </View>
      </Container>
    );
  }

  return (
    <Container>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleFinish} style={styles.closeBtn} accessibilityLabel="Close quiz">
          <Ionicons name="close" size={24} color={colors.textHeading} />
        </TouchableOpacity>
        <View
          style={styles.segments}
          accessible
          accessibilityLabel={`Question ${currentQuiz.currentIndex + 1} of ${currentQuiz.totalQuestions}`}
        >
          {currentQuiz.questions.map((q, i) => (
            <View
              key={q.id}
              style={[
                styles.segment,
                {
                  backgroundColor:
                    q.isCorrect === true ? colors.correct
                    : q.isCorrect === false ? colors.accent
                    : i === currentQuiz.currentIndex ? colors.primary
                    : colors.border,
                },
              ]}
            />
          ))}
        </View>
        <View style={styles.inARow}>
          {inARow >= 2 && (
            <>
              <Ionicons name="flame" size={16} color={amber[200]} />
              <Text variant="label" style={{ color: colors.streakLightText }}>{inARow}</Text>
            </>
          )}
        </View>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.questionContainer}>
          <Text variant="caption" color="primary" style={styles.eyebrow}>
            {scope === 'saved' ? 'Saved words' : currentQuiz.fromLearned ? 'From your words' : 'Quick quiz'} · {currentQuiz.currentIndex + 1} of {currentQuiz.totalQuestions}
          </Text>
          <Text variant="h3" color="heading" style={styles.questionText}>
            {currentQuestion.question}
          </Text>
          <View style={styles.wordInfo}>
            <Text variant="caption" color="muted">{currentQuestion.word.partOfSpeech}</Text>
          </View>
        </View>

        <View style={styles.optionsContainer}>
          {currentQuestion.options.map((option, index) => {
            const isSelected = selectedAnswer === option;
            const isCorrect = option === currentQuestion.correctAnswer;
            const showCorrect = showResult && isCorrect;
            const showWrong = showResult && isSelected && !isCorrect;

            const optionBg = showCorrect
              ? colors.correctLight
              : showWrong
                ? colors.accentLight
                : isSelected
                  ? colors.primaryLight
                  : colors.surface;

            const optionBorder = showCorrect
              ? colors.correct
              : showWrong
                ? colors.accent
                : isSelected
                  ? colors.primary
                  : colors.border;

            const letterBg = showCorrect
              ? colors.correct
              : showWrong
                ? colors.accent
                : isSelected
                  ? colors.primary
                  : colors.border;

            return (
              <TouchableOpacity
                key={index}
                style={[styles.optionBtn, { backgroundColor: optionBg, borderColor: optionBorder }]}
                onPress={() => handleSelectAnswer(option)}
                disabled={showResult}
              >
                <View style={styles.optionContent}>
                  <View style={[styles.optionLetter, { backgroundColor: letterBg }]}>
                    <Text variant="label" color={isSelected || showCorrect || showWrong ? 'white' : 'muted'}>
                      {String.fromCharCode(65 + index)}
                    </Text>
                  </View>
                  <Text variant="body" color="heading" style={styles.optionText} numberOfLines={3}>
                    {option}
                  </Text>
                </View>
                {showCorrect && <Ionicons name="checkmark-circle" size={24} color={colors.correct} />}
                {showWrong && <Ionicons name="close-circle" size={24} color={colors.accent} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {showResult && (
          <View
            style={[styles.feedback, { backgroundColor: currentQuestion.isCorrect ? colors.correctLight : colors.accentLight }]}
            accessibilityLiveRegion="polite"
          >
            <Ionicons
              name={currentQuestion.isCorrect ? 'checkmark-circle' : 'refresh-circle'}
              size={32}
              color={currentQuestion.isCorrect ? colors.correct : colors.accent}
            />
            <View style={styles.feedbackText}>
              <Text variant="h4" style={{ color: currentQuestion.isCorrect ? colors.correctLightText : colors.accentLightText }}>
                {currentQuestion.isCorrect ? 'Nailed it!' : 'Not quite'}
              </Text>
              <Text variant="bodySmall" style={{ color: currentQuestion.isCorrect ? colors.correctLightText : colors.accentLightText }}>
                {feedbackLine(currentQuestion, currentQuiz.fromLearned ? learnedOn(learnedWords, currentQuestion) : null)}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.actionContainer}>
        {!showResult ? (
          <Button title="Check Answer" onPress={handleSubmitAnswer} variant="primary" fullWidth disabled={!selectedAnswer} />
        ) : (
          <Button
            title={currentQuiz.currentIndex + 1 === currentQuiz.totalQuestions ? 'See Results' : 'Next Question'}
            onPress={handleNext}
            variant="primary"
            fullWidth
          />
        )}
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

/** The local day key a quiz word was learned on, if it's one of the person's words. */
function learnedOn(learned: { wordId: string; lastReviewed: string }[], q: QuizQuestion) {
  const entry = learned.find(w => w.wordId === q.word.word.toLowerCase());
  return entry ? new Date(entry.lastReviewed) : null;
}

function feedbackLine(q: QuizQuestion, learnedDate: Date | null) {
  if (!q.isCorrect) return `The right answer is highlighted. You’ll see “${q.word.word}” again soon.`;
  if (!learnedDate) return 'Another word for your collection.';
  if (localDateKey(learnedDate) === localDateKey()) return 'You learned this today. It’s sticking.';
  const day = learnedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `You learned this on ${day}. It’s sticking.`;
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing[6] },
  retryBtn: { marginTop: spacing[5], paddingHorizontal: spacing[6], paddingVertical: spacing[3], borderRadius: borderRadius.full },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[4], marginBottom: spacing[2] },
  closeBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginLeft: -spacing[2] },
  segments: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 8, borderRadius: 4 },
  inARow: { minWidth: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  questionContainer: { marginBottom: spacing[6] },
  eyebrow: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: spacing[2] },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4], borderRadius: borderRadius.xl, marginTop: spacing[4] },
  feedbackText: { flex: 1, gap: 2 },
  questionText: { lineHeight: 32 },
  wordInfo: { marginTop: spacing[2] },
  body: { flex: 1 },
  optionsContainer: { gap: spacing[3] },
  optionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing[4], borderRadius: borderRadius.xl, borderWidth: 2 },
  optionContent: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: spacing[3] },
  optionLetter: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  optionText: { flex: 1 },
  actionContainer: { paddingVertical: spacing[4] },
  resultContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing[4] },
  resultIcon: { width: 120, height: 120, borderRadius: 60, justifyContent: 'center', alignItems: 'center', marginBottom: spacing[6] },
  resultTitle: { marginBottom: spacing[2] },
  resultSubtitle: { marginBottom: spacing[2] },
  scoreContainer: { flexDirection: 'row', alignItems: 'baseline', marginBottom: spacing[2] },
  resultActions: { width: '100%', marginTop: spacing[8], gap: spacing[3] },
  resultBtn: { marginBottom: spacing[2] },
});
