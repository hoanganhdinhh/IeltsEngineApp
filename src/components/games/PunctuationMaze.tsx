import { collection, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig'; // Import trực tiếp biến db từ file firebase.ts
import { useTheme } from '../../hooks/use-theme';

type QuestionOption = {
  id: string;
  text: string;
  correct: boolean;
  explanation: string;
};

type Question = {
  id: number;
  sentence_runon: string;
  options: QuestionOption[];
  target_blank: string;
  skill_tip: string;
};

export default function PunctuationMaze() {
  const theme = useTheme();
  const isDark = theme.background === '#0d1822';
  const statusColors = isDark
    ? {
        success: { background: '#123b2e', border: '#34d399', text: '#a7f3d0' },
        error: { background: '#3f2027', border: '#fb7185', text: '#fecdd3' },
      }
    : {
        success: { background: '#dcfce7', border: '#16a34a', text: '#166534' },
        error: { background: '#fee2e2', border: '#dc2626', text: '#991b1b' },
      };
  const [questionsData, setQuestionsData] = useState<Question[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<QuestionOption | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [gameComplete, setGameComplete] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  // Lấy dữ liệu trực tiếp từ Firestore collection 'PunctuationMazeGame'
  useEffect(() => {
    const collectionRef = collection(db, 'PunctuationMazeGame');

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

        setQuestionsData(data);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading Punctuation Maze questions from Firebase:', error);
        setLoadError('Error loading questions from Firebase.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const currentQuestion: Question | undefined = questionsData[currentLevel];

  const handleOptionClick = (option: QuestionOption) => {
    if (isAnswered) return;
    setSelectedOption(option);
    setIsAnswered(true);
    if (option.correct) {
      setScore((previousScore) => previousScore + 10);
    }
  };

  const handleNext = () => {
    setIsAnswered(false);
    setSelectedOption(null);
    if (currentLevel < questionsData.length - 1) {
      setCurrentLevel((prev) => prev + 1);
    } else {
      setGameComplete(true);
    }
  };

  const restartGame = () => {
    setCurrentLevel(0);
    setScore(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setGameComplete(false);
  };

  // Tính toán phần trăm tiến trình vượt mê cung
  const progressPercentage =
    questionsData.length > 0 ? ((currentLevel + 1) / questionsData.length) * 100 : 0;

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.text }]}>Loading...</Text>
      </View>
    );
  }

  if (loadError || !currentQuestion) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorText, { color: statusColors.error.text }]}>
          {loadError || 'Không tìm thấy dữ liệu Punctuation Maze trên Firebase.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View
          style={[
            styles.cardContainer,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          {/* Header Game */}
          <View style={[styles.header, { backgroundColor: theme.primary }]}>
            <View style={styles.headerLeft}>
              <Text style={[styles.headerTitle, { color: theme.background }]}>
                PUNCTUATION MAZE
              </Text>
              <Text
                style={[
                  styles.headerSubtitle,
                  { color: isDark ? '#0d1822' : '#dbeaf3' },
                ]}
              >
                Master IELTS Grammar: Fix the Run-on Sentences
              </Text>
            </View>
            <View style={[styles.scoreBadge, { backgroundColor: theme.backgroundSelected }]}>
              <Text
                style={[
                  styles.scoreBadgeText,
                  { color: isDark ? '#fbbf24' : '#8a5a00' },
                ]}
              >
                Score: {score}
              </Text>
            </View>
          </View>

          {/* Thanh Mê Cung Tiến Trình (Visual Maze Track) */}
          <View
            style={[
              styles.progressSection,
              { backgroundColor: theme.backgroundSelected, borderBottomColor: theme.border },
            ]}
          >
            <View style={styles.progressLabels}>
              <Text style={[styles.progressLabelText, { color: theme.textSecondary }]}>START</Text>
              <Text style={[styles.progressLabelText, { color: theme.textSecondary }]}>
                LEVEL {currentLevel + 1} / {questionsData.length}
              </Text>
              <Text style={[styles.progressLabelText, { color: theme.textSecondary }]}>
                BAND 9.0
              </Text>
            </View>
            <View
              style={[
                styles.progressBarTrack,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${gameComplete ? 100 : progressPercentage}%`,
                    backgroundColor: isDark ? '#34d399' : '#15803d',
                  },
                ]}
              >
                <Text style={styles.runnerIcon}>🏃‍♂️</Text>
              </View>
            </View>
          </View>

          {/* Màn hình Kết thúc */}
          {gameComplete ? (
            <View style={styles.completeContainer}>
              <Text style={styles.trophyIcon}>🏆</Text>
              <Text
                style={[
                  styles.completeTitle,
                  { color: isDark ? '#fbbf24' : '#8a5a00' },
                ]}
              >
                Maze Completed!
              </Text>
              <Text style={[styles.completeDescription, { color: theme.textSecondary }]}>
                Congratulations! You have successfully navigated the punctuation maze and mastered the art of fixing run-on sentences.
              </Text>

              <View
                style={[
                  styles.totalScoreBox,
                  { backgroundColor: theme.backgroundSelected, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.totalScoreLabel, { color: theme.textSecondary }]}>
                  Total Score
                </Text>
                <Text
                  style={[
                    styles.totalScoreValue,
                    { color: isDark ? '#4ade80' : '#15803d' },
                  ]}
                >
                  {score} XP
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: theme.primary }]}
                activeOpacity={0.85}
                onPress={restartGame}
              >
                <Text style={[styles.primaryButtonText, { color: theme.background }]}>
                  Play Again
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Màn hình Chơi game */
            <View style={styles.gameBody}>
              {/* Chướng ngại vật câu hỏi */}
              <View style={styles.questionSection}>
                <View
                  style={[
                    styles.errorTag,
                    {
                      backgroundColor: statusColors.error.background,
                      borderColor: statusColors.error.border,
                    },
                  ]}
                >
                  <Text style={[styles.errorTagText, { color: statusColors.error.text }]}>
                    🛑 Error: Run-on Sentence
                  </Text>
                </View>

                <View
                  style={[
                    styles.sentenceBox,
                    { backgroundColor: theme.backgroundSelected, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.sentenceText, { color: theme.text }]}>
                    &quot;{currentQuestion.sentence_runon}&quot;
                  </Text>
                </View>

                <Text style={[styles.targetPointText, { color: theme.primary }]}>
                  Target Point:{' '}
                  <Text style={[styles.targetPointHighlight, { color: theme.text }]}>
                    {currentQuestion.target_blank}
                  </Text>
                </Text>
              </View>

              {/* Các ngã đường lựa chọn dấu câu */}
              <View style={styles.optionsList}>
                {currentQuestion.options.map((option) => {
                  let optionBackground: string = theme.backgroundSelected;
                  let optionBorder: string = theme.border;
                  let optionColor: string = theme.text;

                  if (isAnswered) {
                    if (option.correct) {
                      optionBackground = statusColors.success.background;
                      optionBorder = statusColors.success.border;
                      optionColor = statusColors.success.text;
                    } else if (selectedOption?.id === option.id) {
                      optionBackground = statusColors.error.background;
                      optionBorder = statusColors.error.border;
                      optionColor = statusColors.error.text;
                    } else {
                      optionBackground = theme.backgroundElement;
                      optionBorder = theme.border;
                    }
                  }

                  return (
                    <TouchableOpacity
                      key={option.id}
                      disabled={isAnswered}
                      activeOpacity={0.8}
                      onPress={() => handleOptionClick(option)}
                      style={[
                        styles.optionCard,
                        { backgroundColor: optionBackground, borderColor: optionBorder },
                        isAnswered && selectedOption?.id !== option.id && !option.correct
                          ? { opacity: 0.65 }
                          : undefined,
                      ]}
                    >
                      <View
                        style={[
                          styles.optionIdBadge,
                          { backgroundColor: theme.background, borderColor: theme.border },
                        ]}
                      >
                        <Text style={[styles.optionIdText, { color: theme.primary }]}>
                          {option.id}
                        </Text>
                      </View>
                      <Text style={[styles.optionText, { color: optionColor }]}>
                        {option.text}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Giải thích & Mẹo ngữ pháp sau khi trả lời */}
              {isAnswered && selectedOption && (
                <View
                  style={[
                    styles.feedbackBox,
                    selectedOption.correct
                      ? {
                          backgroundColor: statusColors.success.background,
                          borderColor: statusColors.success.border,
                        }
                      : {
                          backgroundColor: statusColors.error.background,
                          borderColor: statusColors.error.border,
                        },
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackTitle,
                      {
                        color: selectedOption.correct
                          ? statusColors.success.text
                          : statusColors.error.text,
                      },
                    ]}
                  >
                    {selectedOption.correct ? 'Correct!' : 'Incorrect'}
                  </Text>
                  <Text style={[styles.feedbackExplanation, { color: theme.textSecondary }]}>
                    {selectedOption.explanation}
                  </Text>

                  {currentQuestion.skill_tip && (
                    <View style={[styles.tipBox, { backgroundColor: theme.backgroundSelected }]}>
                      <Text style={[styles.tipText, { color: theme.textSecondary }]}>
                        💡 <Text style={[styles.tipBold, { color: theme.primary }]}>IELTS Tip:</Text>{' '}
                        {currentQuestion.skill_tip}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[styles.nextButton, { backgroundColor: theme.primary }]}
                    activeOpacity={0.85}
                    onPress={handleNext}
                  >
                    <Text style={[styles.nextButtonText, { color: theme.background }]}>
                      {currentLevel < questionsData.length - 1
                        ? 'Next Question'
                        : 'View Results'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>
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
justifyContent: 'center',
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
cardContainer: {
backgroundColor: '#1E293B', // slate-800
borderRadius: 20,
borderWidth: 1,
borderColor: '#334155', // slate-700
overflow: 'hidden',
},
header: {
backgroundColor: '#4F46E5', // indigo-600
padding: 18,
flexDirection: 'row',
justifyContent: 'space-between',
alignItems: 'center',
gap: 12,
},
headerLeft: {
flex: 1,
},
headerTitle: {
fontSize: 20,
fontWeight: '900',
color: '#FFFFFF',
letterSpacing: 0.8,
},
headerSubtitle: {
fontSize: 12,
color: '#C7D2FE', // indigo-200
marginTop: 4,
},
scoreBadge: {
backgroundColor: 'rgba(15, 23, 42, 0.55)',
paddingHorizontal: 12,
paddingVertical: 6,
borderRadius: 999,
},
scoreBadgeText: {
color: '#FACC15', // yellow-400
fontWeight: '800',
fontSize: 13,
},
progressSection: {
backgroundColor: '#020617', // slate-950
padding: 14,
borderBottomWidth: 1,
borderBottomColor: '#1E293B',
},
progressLabels: {
flexDirection: 'row',
justifyContent: 'space-between',
marginBottom: 6,
},
progressLabelText: {
fontSize: 11,
color: '#94A3B8',
fontWeight: '700',
},
progressBarTrack: {
width: '100%',
height: 18,
backgroundColor: '#1E293B',
borderRadius: 999,
borderWidth: 1,
borderColor: '#334155',
overflow: 'hidden',
justifyContent: 'center',
},
progressBarFill: {
height: '100%',
backgroundColor: '#10B981', // emerald-500
borderRadius: 999,
alignItems: 'flex-end',
justifyContent: 'center',
paddingRight: 4,
minWidth: 24,
},
runnerIcon: {
fontSize: 11,
},
gameBody: {
padding: 18,
gap: 18,
},
questionSection: {
gap: 10,
},
errorTag: {
alignSelf: 'flex-start',
backgroundColor: 'rgba(239, 68, 68, 0.18)',
borderWidth: 1,
borderColor: 'rgba(239, 68, 68, 0.35)',
paddingHorizontal: 10,
paddingVertical: 4,
borderRadius: 6,
},
errorTagText: {
color: '#F87171',
fontSize: 11,
fontWeight: '800',
textTransform: 'uppercase',
},
sentenceBox: {
backgroundColor: 'rgba(15, 23, 42, 0.85)',
padding: 16,
borderRadius: 12,
borderWidth: 1,
borderColor: '#334155',
},
sentenceText: {
fontSize: 16,
lineHeight: 24,
fontStyle: 'italic',
fontWeight: '500',
color: '#E2E8F0',
},
targetPointText: {
fontSize: 13,
color: '#818CF8', // indigo-400
fontWeight: '600',
},
targetPointHighlight: {
color: '#FFFFFF',
fontWeight: '800',
textDecorationLine: 'underline',
},
optionsList: {
gap: 10,
},
optionCard: {
flexDirection: 'row',
alignItems: 'center',
padding: 14,
borderRadius: 12,
borderWidth: 2,
gap: 12,
},
optionDefault: {
backgroundColor: 'rgba(51, 65, 85, 0.5)',
borderColor: '#475569',
},
optionCorrect: {
backgroundColor: 'rgba(5, 150, 105, 0.28)',
borderColor: '#10B981',
},
optionIncorrect: {
backgroundColor: 'rgba(220, 38, 38, 0.28)',
borderColor: '#EF4444',
},
optionDisabled: {
backgroundColor: '#1E293B',
borderColor: '#334155',
opacity: 0.45,
},
optionIdBadge: {
width: 28,
height: 28,
borderRadius: 8,
backgroundColor: 'rgba(15, 23, 42, 0.7)',
borderWidth: 1,
borderColor: '#334155',
justifyContent: 'center',
alignItems: 'center',
},
optionIdText: {
color: '#FFFFFF',
fontSize: 12,
fontWeight: '800',
},
optionText: {
flex: 1,
fontSize: 15,
fontWeight: '600',
lineHeight: 21,
},
optionTextDefault: {
color: '#E2E8F0',
},
optionTextCorrect: {
color: '#6EE7B7', // emerald-300
},
optionTextIncorrect: {
color: '#FCA5A5', // red-300
},
optionTextDisabled: {
color: '#94A3B8',
},
feedbackBox: {
padding: 16,
borderRadius: 14,
borderWidth: 1.5,
gap: 10,
},
feedbackCorrect: {
backgroundColor: 'rgba(6, 78, 59, 0.4)',
borderColor: '#059669',
},
feedbackIncorrect: {
backgroundColor: 'rgba(127, 29, 29, 0.4)',
borderColor: '#DC2626',
},
feedbackTitle: {
fontSize: 16,
fontWeight: '800',
},
feedbackTitleCorrect: {
color: '#34D399',
},
feedbackTitleIncorrect: {
color: '#F87171',
},
feedbackExplanation: {
fontSize: 14,
color: '#E2E8F0',
lineHeight: 20,
},
tipBox: {
backgroundColor: 'rgba(15, 23, 42, 0.65)',
padding: 10,
borderRadius: 8,
},
tipText: {
fontSize: 13,
color: '#CBD5E1',
lineHeight: 19,
},
tipBold: {
fontWeight: '800',
color: '#FACC15',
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
completeContainer: {
padding: 28,
alignItems: 'center',
gap: 16,
},
trophyIcon: {
fontSize: 56,
},
completeTitle: {
fontSize: 28,
fontWeight: '900',
color: '#FACC15',
},
completeDescription: {
fontSize: 14,
color: '#CBD5E1',
textAlign: 'center',
lineHeight: 21,
},
totalScoreBox: {
backgroundColor: '#0F172A',
paddingHorizontal: 32,
paddingVertical: 16,
borderRadius: 14,
borderWidth: 1,
borderColor: '#334155',
alignItems: 'center',
marginVertical: 8,
},
totalScoreLabel: {
fontSize: 13,
color: '#94A3B8',
marginBottom: 4,
},
totalScoreValue: {
fontSize: 34,
fontWeight: '900',
color: '#4ADE80',
},
primaryButton: {
backgroundColor: '#4F46E5',
paddingVertical: 14,
paddingHorizontal: 36,
borderRadius: 12,
width: '100%',
alignItems: 'center',
},
primaryButtonText: {
color: '#FFFFFF',
fontSize: 16,
fontWeight: '800',
},
});