import { useTheme } from '../../hooks/use-theme';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { Trophy, Car, RefreshCw, Clock, CheckCircle2, XCircle } from 'lucide-react-native';
import { db } from '../../../firebaseConfig'; // Import trực tiếp biến db từ file firebase.ts
import { collection, onSnapshot } from 'firebase/firestore';

interface Option {
  text: string;
  isCorrect: boolean;
  band: string;
}

interface Question {
  id: number;
  sentence: string;
  underlined: string;
  options: Option[];
  explanation: string;
}

type GameState = 'START' | 'PLAYING' | 'FINISHED';

export default function ParaphraseSprint() {
  const theme = useTheme();
  const isDark = theme.background === '#0d1822';
  const statusColors = isDark
    ? {
        success: { background: '#123b2e', border: '#34d399', text: '#a7f3d0', icon: '#6ee7b7' },
        error: { background: '#3f2027', border: '#fb7185', text: '#fecdd3', icon: '#fda4af' },
      }
    : {
        success: { background: '#dcfce7', border: '#16a34a', text: '#166534', icon: '#15803d' },
        error: { background: '#fee2e2', border: '#dc2626', text: '#991b1b', icon: '#b91c1c' },
      };
  const timerColors = isDark
    ? { safe: '#6ee7b7', danger: '#fda4af' }
    : { safe: '#047857', danger: '#be123c' };
  const goldColor = isDark ? '#fbbf24' : '#8a5a00';
  const playerCarColor = isDark ? '#34d399' : '#047857';
  const rivalCarColor = isDark ? '#fb7185' : '#b91c1c';
  const [questions, setQuestions] = useState<Question[]>([]);
  const [gameState, setGameState] = useState<GameState>('START');
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [playerProgress, setPlayerProgress] = useState<number>(0);
  const [rivalProgress, setRivalProgress] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(15);
  const [selectedAnswer, setSelectedAnswer] = useState<Option | null>(null);
  const [feedback, setFeedback] = useState<'CORRECT' | 'WRONG' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  const timerColor = timeLeft <= 5 ? timerColors.danger : timerColors.safe;
  const currentQuestion: Question | undefined = questions[currentIdx];
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finishTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeLeftRef = useRef(15);
  const playerProgressRef = useRef(0);
  const rivalProgressRef = useRef(0);

  // Lấy dữ liệu trực tiếp từ Firestore collection 'ParaphraseSprintGame'
  useEffect(() => {
    const collectionRef = collection(db, 'ParaphraseSprintGame');

    const unsubscribe = onSnapshot(
      collectionRef,
      (snapshot) => {
        const data: Question[] = snapshot.docs
          .map((doc) => {
            const rawData = doc.data();
            return {
              ...(rawData as Omit<Question, 'id'>),
              id: Number(rawData.id ?? doc.id),
            };
          })
          .sort((first, second) => first.id - second.id);

        setQuestions(data);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading Paraphrase Sprint questions from Firebase:', error);
        setLoadError('Cannot load data from Firebase.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const resetQuestionState = (time: number) => {
    timeLeftRef.current = time;
    setSelectedAnswer(null);
    setFeedback(null);
    setTimeLeft(time);
  };

  const startGame = () => {
    if (questions.length === 0) return;
    if (timerRef.current) clearInterval(timerRef.current);
    if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);

    setGameState('PLAYING');
    setCurrentIdx(0);
    setScore(0);
    playerProgressRef.current = 0;
    rivalProgressRef.current = 0;
    setPlayerProgress(0);
    setRivalProgress(0);
    resetQuestionState(15);
  };

  const endGame = useCallback(() => {
    setGameState('FINISHED');
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (finishTimeoutRef.current) {
      clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
  }, []);

  const handleAnswerSelection = useCallback(
    (option: Option | null, isCorrect: boolean) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setSelectedAnswer(option);

      if (isCorrect) {
        setFeedback('CORRECT');
        setScore((prev) => prev + 1);
        const nextPlayerProgress = Math.min(
          100,
          playerProgressRef.current + 25
        );
        playerProgressRef.current = nextPlayerProgress;
        setPlayerProgress(nextPlayerProgress);
        if (nextPlayerProgress >= 100) {
          finishTimeoutRef.current = setTimeout(endGame, 1500);
        }
      } else {
        setFeedback('WRONG');
        const nextRivalProgress = Math.min(
          100,
          rivalProgressRef.current + 12
        );
        rivalProgressRef.current = nextRivalProgress;
        setRivalProgress(nextRivalProgress);
        if (nextRivalProgress >= 100) endGame();
      }
    },
    [endGame]
  );

  // Bộ đếm ngược thời gian & Di chuyển xe đối thủ AI
  useEffect(() => {
    if (gameState === 'PLAYING' && !feedback) {
      timerRef.current = setInterval(() => {
        const nextTime = Math.max(0, timeLeftRef.current - 1);
        timeLeftRef.current = nextTime;
        setTimeLeft(nextTime);

        if (nextTime === 0) {
          handleAnswerSelection(null, false);
          return;
        }

        const nextRivalProgress = Math.min(
          100,
          rivalProgressRef.current + Math.random() * 1.8
        );
        rivalProgressRef.current = nextRivalProgress;
        setRivalProgress(nextRivalProgress);
        if (nextRivalProgress >= 100) endGame();
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [gameState, feedback, handleAnswerSelection, endGame]);

  const nextQuestion = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((prev) => prev + 1);
      resetQuestionState(15);
    } else {
      endGame();
    }
  };

  // Tô sáng cụm từ cần paraphrase trong câu
  const renderHighlightedSentence = (sentence: string, underlined: string) => {
    const underlinedIndex = sentence.indexOf(underlined);
    if (!underlined || underlinedIndex === -1) {
      return <Text style={[styles.sentenceText, { color: theme.text }]}>{sentence}</Text>;
    }

    return (
      <Text style={[styles.sentenceText, { color: theme.text }]}>
        {sentence.slice(0, underlinedIndex)}
        <Text style={[
          styles.underlinedWord,
          { color: theme.primary, backgroundColor: theme.backgroundSelected },
        ]}>
          {' '}{underlined}{' '}
        </Text>
        {sentence.slice(underlinedIndex + underlined.length)}
      </Text>
    );
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Loading...</Text>
      </View>
    );
  }

  if (loadError || !currentQuestion) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorText, { color: theme.text }]}>
          {loadError || 'Cannot find any Paraphrase Sprint questions.'}
        </Text>
      </View>
    );
  }

  const isPlayerWinner = playerProgress >= rivalProgress;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* HEADER BAR */}
        <View style={[
          styles.header,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
          <View style={styles.headerTitles}>
            <Text style={[styles.headerTitle, { color: theme.primary }]}>PARAPHRASE SPRINT</Text>
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              IELTS LEXICAL RESOURCE SPEEDRUN
            </Text>
          </View>

          {gameState === 'PLAYING' && (
            <View style={styles.headerStats}>
              <View style={[
                styles.timerBox,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}>
                <Clock
                  size={18}
                  color={timerColor}
                />
                <Text style={[styles.timerText, { color: timerColor }]}>
                  {timeLeft}s
                </Text>
              </View>

              <View style={styles.progressInfo}>
                <Text style={[styles.progressLabel, { color: theme.textSecondary }]}>QUESTION</Text>
                <Text style={[styles.progressValue, { color: theme.primary }]}>
                  {currentIdx + 1} / {questions.length}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* MÀN HÌNH BẮT ĐẦU */}
        {gameState === 'START' && (
          <View style={styles.startContainer}>
            <View style={[
              styles.introCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              <Trophy size={48} color={goldColor} />
              <Text style={[styles.introTitle, { color: theme.text }]}>Paraphrase Sprint</Text>
              <Text style={[styles.introDesc, { color: theme.textSecondary }]}>
                Test your paraphrasing skills in a fast-paced race against an AI opponent! Choose the best paraphrase for the underlined phrase in each sentence. Each correct answer moves your car forward, while mistakes give your AI rival a chance to catch up. Can you reach the finish line first and achieve a high band score?
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.startButton, { backgroundColor: theme.primary }]}
              activeOpacity={0.85}
              onPress={startGame}
            >
              <Text style={[styles.startButtonText, { color: theme.background }]}>Begin</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MÀN HÌNH ĐANG ĐUA */}
        {gameState === 'PLAYING' && (
          <View style={styles.playingContainer}>
            {/* ĐƯỜNG ĐUA XE (RACE TRACK) */}
            <View style={[
              styles.raceTrackCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              {/* Làn đua của người chơi */}
              <View style={[
                styles.lane,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}>
                <View style={[styles.startLine, { backgroundColor: playerCarColor }]} />
                <Text style={[styles.laneLabel, { color: theme.textSecondary }]}>YOU</Text>
                <Text style={[styles.finishLabel, { color: theme.text }]}>FINISH</Text>

                <View
                  style={[
                    styles.carContainer,
                    { left: `${Math.min(72, playerProgress * 0.72)}%` },
                  ]}
                >
                  <Car size={30} color={playerCarColor} />
                  <View style={[
                    styles.playerBandBadge,
                    { backgroundColor: statusColors.success.background, borderColor: statusColors.success.border },
                  ]}>
                    <Text style={[styles.playerBandText, { color: statusColors.success.text }]}>
                      Band {Math.min(9, score + 5)}.0
                    </Text>
                  </View>
                </View>
              </View>

              {/* Làn đua của đối thủ AI */}
              <View style={[
                styles.lane,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}>
                <View style={[styles.startLine, { backgroundColor: rivalCarColor }]} />
                <Text style={[styles.laneLabel, { color: theme.textSecondary }]}>AI RIVAL</Text>
                <Text style={[styles.finishLabel, { color: theme.text }]}>FINISH</Text>

                <View
                  style={[
                    styles.carContainer,
                    { left: `${Math.min(72, rivalProgress * 0.72)}%` },
                  ]}
                >
                  <Car size={30} color={rivalCarColor} />
                  <View style={[
                    styles.rivalBandBadge,
                    { backgroundColor: statusColors.error.background, borderColor: statusColors.error.border },
                  ]}>
                    <Text style={[styles.rivalBandText, { color: statusColors.error.text }]}>AI</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* THẺ CÂU HỎI */}
            <View style={[
              styles.questionCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              <Text style={[styles.questionPrompt, { color: theme.textSecondary }]}>
                Choose the best paraphrase for the underlined phrase:
              </Text>
              {renderHighlightedSentence(
                currentQuestion.sentence,
                currentQuestion.underlined
              )}
            </View>

            {/* DANH SÁCH LỰA CHỌN */}
            <View style={styles.optionsList}>
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedAnswer?.text === option.text;
                let optionBackground: string = theme.backgroundElement;
                let optionBorder: string = theme.border;
                let optionColor: string = theme.text;
                let optionOpacity = 1;

                if (feedback && selectedAnswer) {
                  if (option.isCorrect) {
                    optionBackground = statusColors.success.background;
                    optionBorder = statusColors.success.border;
                    optionColor = statusColors.success.text;
                  } else if (isSelected) {
                    optionBackground = statusColors.error.background;
                    optionBorder = statusColors.error.border;
                    optionColor = statusColors.error.text;
                  } else {
                    optionOpacity = 0.65;
                  }
                }

                return (
                  <TouchableOpacity
                    key={`${option.text}-${idx}`}
                    disabled={feedback !== null}
                    activeOpacity={0.8}
                    onPress={() =>
                      handleAnswerSelection(option, option.isCorrect)
                    }
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor: optionBackground,
                        borderColor: optionBorder,
                        opacity: optionOpacity,
                      },
                    ]}
                  >
                    <Text style={[styles.optionText, { color: optionColor }]}>
                      {option.text}
                    </Text>
                    <View style={[styles.bandTag, { backgroundColor: theme.backgroundSelected }]}>
                      <Text style={[styles.bandTagText, { color: theme.primary }]}>{option.band}</Text>
                    </View>
                    {feedback && selectedAnswer && option.isCorrect && (
                      <CheckCircle2 size={20} color={statusColors.success.icon} />
                    )}
                    {feedback && selectedAnswer && isSelected && !option.isCorrect && (
                      <XCircle size={20} color={statusColors.error.icon} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {feedback && (
              <View
                style={[
                  styles.feedbackCard,
                  {
                    backgroundColor: feedback === 'CORRECT'
                      ? statusColors.success.background
                      : statusColors.error.background,
                    borderColor: feedback === 'CORRECT'
                      ? statusColors.success.border
                      : statusColors.error.border,
                  },
                ]}
              >
                <View style={styles.feedbackHeader}>
                  {feedback === 'CORRECT' ? (
                  <CheckCircle2 size={22} color={statusColors.success.icon} />
                  ) : (
                  <XCircle size={22} color={statusColors.error.icon} />
                  )}
                  <Text
                    style={[
                      styles.feedbackTitle,
                    {
                      color: feedback === 'CORRECT'
                        ? statusColors.success.text
                        : statusColors.error.text,
                    },
                    ]}
                  >
                    {!selectedAnswer
                      ? "Time's up"
                      : feedback === 'CORRECT'
                        ? 'Correct!'
                        : 'Incorrect'}
                  </Text>
                </View>
                {selectedAnswer && (
                  <Text style={[styles.explanationText, { color: theme.textSecondary }]}>
                    {currentQuestion.explanation}
                  </Text>
                )}

                {playerProgress < 100 && (
                  <TouchableOpacity
                    style={[styles.nextButton, { backgroundColor: theme.primary }]}
                    activeOpacity={0.85}
                    onPress={nextQuestion}
                  >
                    <Text style={[styles.nextButtonText, { color: theme.background }]}>
                      {currentIdx + 1 < questions.length
                        ? 'Next Question'
                        : 'Finish'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}

        {gameState === 'FINISHED' && (
          <View style={styles.finishedContainer}>
            <View style={[
              styles.finishedCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              <Trophy
                size={60}
                color={isPlayerWinner ? goldColor : theme.textSecondary}
              />
              <Text style={[styles.finishedTitle, { color: theme.text }]}>
                {isPlayerWinner ? 'YOU WIN!' : 'AI WINS!'}
              </Text>
              <Text style={[styles.finishedSubtitle, { color: theme.textSecondary }]}>Race complete</Text>
              <Text style={[styles.bandResult, { color: theme.primary }]}>
                Band {Math.min(9, score + 5)}.0
              </Text>
              <TouchableOpacity
                style={[styles.restartButton, { backgroundColor: theme.primary }]}
                activeOpacity={0.85}
                onPress={startGame}
              >
                <RefreshCw size={20} color={theme.background} />
                <Text style={[styles.restartButtonText, { color: theme.background }]}>Play Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
safeArea: {
flex: 1,
backgroundColor: '#0F172A', // slate-900
},
scrollContainer: {
flexGrow: 1,
padding: 16,
},
centerContainer: {
flex: 1,
backgroundColor: '#0F172A',
justifyContent: 'center',
alignItems: 'center',
padding: 24,
},
loadingText: {
color: '#FFFFFF',
marginTop: 12,
fontSize: 16,
fontWeight: '600',
},
errorText: {
color: '#F87171',
fontSize: 16,
textAlign: 'center',
},
header: {
backgroundColor: '#1E293B', // slate-800
borderRadius: 16,
padding: 16,
borderWidth: 1,
borderColor: '#334155',
flexDirection: 'row',
justifyContent: 'space-between',
alignItems: 'center',
marginBottom: 18,
},
headerTitles: {
flex: 1,
marginRight: 8,
},
headerTitle: {
fontSize: 18,
fontWeight: '900',
color: '#FFFFFF',
letterSpacing: 0.8,
},
headerSubtitle: {
fontSize: 11,
color: '#94A3B8',
fontWeight: '700',
marginTop: 2,
},
headerStats: {
flexDirection: 'row',
alignItems: 'center',
gap: 12,
},
timerBox: {
flexDirection: 'row',
alignItems: 'center',
gap: 6,
backgroundColor: '#0F172A',
paddingHorizontal: 12,
paddingVertical: 8,
borderRadius: 10,
borderWidth: 1,
borderColor: '#334155',
},
timerText: {
color: '#FFFFFF',
fontSize: 16,
fontWeight: '800',
},
timerTextDanger: {
color: '#EF4444',
},
progressInfo: {
alignItems: 'flex-end',
},
progressLabel: {
fontSize: 10,
color: '#94A3B8',
fontWeight: '700',
},
progressValue: {
fontSize: 14,
fontWeight: '900',
color: '#818CF8',
},
startContainer: {
flex: 1,
justifyContent: 'center',
alignItems: 'center',
gap: 24,
},
introCard: {
backgroundColor: '#1E293B',
padding: 28,
borderRadius: 20,
borderWidth: 1,
borderColor: '#334155',
alignItems: 'center',
width: '100%',
gap: 12,
},
introTitle: {
fontSize: 22,
fontWeight: '900',
color: '#FFFFFF',
textAlign: 'center',
},
introDesc: {
fontSize: 15,
color: '#CBD5E1',
textAlign: 'center',
lineHeight: 22,
},
startButton: {
backgroundColor: '#4F46E5',
paddingVertical: 15,
paddingHorizontal: 36,
borderRadius: 14,
width: '100%',
alignItems: 'center',
},
startButtonText: {
color: '#FFFFFF',
fontSize: 18,
fontWeight: '800',
},
playingContainer: {
gap: 16,
paddingBottom: 24,
},
raceTrackCard: {
backgroundColor: '#020617', // slate-950
borderRadius: 16,
padding: 14,
borderWidth: 2,
borderColor: '#1E293B',
gap: 12,
},
lane: {
height: 52,
backgroundColor: '#0F172A',
borderRadius: 12,
borderWidth: 1,
borderColor: '#1E293B',
justifyContent: 'center',
paddingHorizontal: 14,
position: 'relative',
overflow: 'hidden',
},
startLine: {
position: 'absolute',
left: 0,
top: 0,
bottom: 0,
width: 6,
},
playerStartLine: {
backgroundColor: '#10B981',
},
rivalStartLine: {
backgroundColor: '#F43F5E',
},
laneLabel: {
position: 'absolute',
left: 14,
fontSize: 11,
fontWeight: '800',
color: '#334155',
letterSpacing: 1,
},
finishLabel: {
position: 'absolute',
right: 12,
fontSize: 13,
fontWeight: '900',
color: '#1E293B',
letterSpacing: 1,
},
carContainer: {
position: 'absolute',
flexDirection: 'row',
alignItems: 'center',
gap: 4,
zIndex: 10,
},
playerBandBadge: {
backgroundColor: 'rgba(16, 185, 129, 0.2)',
borderWidth: 1,
borderColor: 'rgba(16, 185, 129, 0.4)',
paddingHorizontal: 6,
paddingVertical: 2,
borderRadius: 6,
},
playerBandText: {
color: '#6EE7B7',
fontSize: 10,
fontWeight: '800',
},
rivalBandBadge: {
backgroundColor: 'rgba(244, 63, 94, 0.2)',
borderWidth: 1,
borderColor: 'rgba(244, 63, 94, 0.4)',
paddingHorizontal: 6,
paddingVertical: 2,
borderRadius: 6,
},
rivalBandText: {
color: '#FDA4AF',
fontSize: 10,
fontWeight: '800',
},
questionCard: {
backgroundColor: '#FFFFFF',
padding: 18,
borderRadius: 16,
gap: 10,
},
questionPrompt: {
fontSize: 13,
fontWeight: '700',
color: '#64748B',
},
sentenceText: {
fontSize: 18,
lineHeight: 28,
color: '#1E293B',
fontWeight: '500',
},
underlinedWord: {
color: '#4338CA',
fontWeight: '800',
backgroundColor: '#EEF2FF',
textDecorationLine: 'underline',
},
optionsList: {
gap: 10,
},
optionCard: {
flexDirection: 'row',
alignItems: 'center',
justifyContent: 'space-between',
padding: 16,
borderRadius: 14,
borderWidth: 2,
gap: 10,
},
optionDefault: {
backgroundColor: '#1E293B',
borderColor: '#334155',
},
optionCorrect: {
backgroundColor: 'rgba(16, 185, 129, 0.22)',
borderColor: '#10B981',
},
optionIncorrect: {
backgroundColor: 'rgba(239, 68, 68, 0.22)',
borderColor: '#EF4444',
},
optionDimmed: {
backgroundColor: '#1E293B',
borderColor: '#334155',
opacity: 0.45,
},
optionText: {
flex: 1,
fontSize: 15,
fontWeight: '700',
lineHeight: 21,
},
optionTextDefault: {
color: '#F1F5F9',
},
optionTextCorrect: {
color: '#6EE7B7',
},
optionTextIncorrect: {
color: '#FCA5A5',
},
bandTag: {
backgroundColor: 'rgba(15, 23, 42, 0.7)',
paddingHorizontal: 8,
paddingVertical: 4,
borderRadius: 6,
},
bandTagText: {
color: '#FACC15',
fontSize: 11,
fontWeight: '800',
},
feedbackCard: {
padding: 16,
borderRadius: 14,
borderWidth: 1.5,
gap: 10,
},
feedbackCardCorrect: {
backgroundColor: 'rgba(6, 78, 59, 0.45)',
borderColor: '#059669',
},
feedbackCardWrong: {
backgroundColor: 'rgba(127, 29, 29, 0.45)',
borderColor: '#DC2626',
},
feedbackHeader: {
flexDirection: 'row',
alignItems: 'center',
gap: 8,
},
feedbackTitle: {
fontSize: 16,
fontWeight: '800',
},
feedbackTitleCorrect: {
color: '#34D399',
},
feedbackTitleWrong: {
color: '#F87171',
},
explanationText: {
fontSize: 14,
color: '#E2E8F0',
lineHeight: 20,
},
nextButton: {
backgroundColor: '#4F46E5',
paddingVertical: 13,
borderRadius: 10,
alignItems: 'center',
marginTop: 4,
},
nextButtonText: {
color: '#FFFFFF',
fontSize: 15,
fontWeight: '800',
},
finishedContainer: {
flex: 1,
justifyContent: 'center',
alignItems: 'center',
gap: 24,
},
finishedCard: {
backgroundColor: '#1E293B',
padding: 28,
borderRadius: 20,
borderWidth: 1,
borderColor: '#334155',
alignItems: 'center',
width: '100%',
gap: 10,
},
finishedTitle: {
fontSize: 26,
fontWeight: '900',
color: '#FFFFFF',
marginTop: 6,
},
finishedSubtitle: {
fontSize: 16,
color: '#CBD5E1',
},
bandResult: {
fontSize: 20,
fontWeight: '900',
color: '#FACC15',
marginTop: 4,
},
restartButton: {
flexDirection: 'row',
alignItems: 'center',
justifyContent: 'center',
gap: 8,
backgroundColor: '#4F46E5',
paddingVertical: 15,
borderRadius: 14,
width: '100%',
},
restartButtonText: {
color: '#FFFFFF',
fontSize: 17,
fontWeight: '800',
},
});