import { useTheme } from '../../hooks/use-theme';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig'; // Import trực tiếp biến db từ file firebase.ts
import { collection, onSnapshot } from 'firebase/firestore';

// Định nghĩa kiểu dữ liệu cho một câu
interface SentenceItem {
  id: string;
  text: string;
  role: 'Topic Sentence' | 'Explanation' | 'Example' | 'Result';
}

// Định nghĩa kiểu dữ liệu cho một bài tập (Puzzle)
interface PuzzleData {
  id: number;
  topic: string;
  shuffledSentences: SentenceItem[];
  correctOrderIds: string[];
}

export const ParagraphPuzzle: React.FC = () => {
  const theme = useTheme();
  const [puzzles, setPuzzles] = useState<PuzzleData[]>([]);
  const [currentPuzzleIndex, setCurrentPuzzleIndex] = useState<number>(0);
  const [sentences, setSentences] = useState<SentenceItem[]>([]);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  // Lấy dữ liệu trực tiếp từ Firestore collection 'ParagraphPuzzleGame'
  useEffect(() => {
    const collectionRef = collection(db, 'ParagraphPuzzleGame');

    const unsubscribe = onSnapshot(
      collectionRef,
      (snapshot) => {
        const data: PuzzleData[] = snapshot.docs
          .map((doc) => {
            const rawData = doc.data();
            return {
              ...(rawData as Omit<PuzzleData, 'id'>),
              id: Number(rawData.id ?? doc.id),
            };
          })
          .sort((first, second) => first.id - second.id);

        setPuzzles(data);
        if (data.length > 0) {
          const initialSentences = data[0]?.shuffledSentences ?? [];
          setSentences((currentSentences) =>
            currentSentences.length === 0 ? initialSentences : currentSentences
          );
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error loading Paragraph Puzzle questions from Firebase:', error);
        setLoadError('Cannot load data from Firebase.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const currentPuzzle: PuzzleData | undefined = puzzles[currentPuzzleIndex];

  // Hàm di chuyển vị trí câu lên/xuống
  const moveSentence = (index: number, direction: 'up' | 'down') => {
    const updated = [...sentences];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= updated.length) return;

    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;

    setSentences(updated);
    setIsSubmitted(false);
  };

  // Kiểm tra đáp án
  const handleCheckAnswer = () => {
    if (!currentPuzzle) return;

    const userOrder = sentences.map((s) => s.id);
    const correct =
      JSON.stringify(userOrder) === JSON.stringify(currentPuzzle.correctOrderIds);

    setIsSubmitted(true);
    setIsCorrect(correct);
  };

  // Chuyển sang bài tiếp theo
  const handleNextPuzzle = () => {
    const nextIndex = (currentPuzzleIndex + 1) % puzzles.length;
    setCurrentPuzzleIndex(nextIndex);
    setSentences(puzzles[nextIndex]?.shuffledSentences || []);
    setIsSubmitted(false);
    setIsCorrect(false);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (loadError || !currentPuzzle) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>
          {loadError || 'Cannot find any Paragraph Puzzle questions.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={[
          styles.card,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Paragraph Puzzle</Text>
            <View style={styles.counterBadge}>
              <Text style={styles.counterText}>
                Bài {currentPuzzleIndex + 1}/{puzzles.length}
              </Text>
            </View>
          </View>

          <Text style={[styles.topicText, { color: theme.textSecondary }]}>
            <Text style={styles.boldText}>Topic: </Text>
            {currentPuzzle.topic}
          </Text>

          <View style={[styles.structureHintBox, { backgroundColor: theme.backgroundSelected }]}>
            <Text style={[styles.structureHintText, { color: theme.textSecondary }]}>
              Structure:{' '}
              <Text style={styles.structureHighlight}>
                Topic Sentence → Explanation → Example → Result
              </Text>
            </Text>
          </View>

          {/* Danh sách các câu cần sắp xếp */}
          <View style={styles.sentencesList}>
            {sentences.map((item, index) => {
              const isFirst = index === 0;
              const isLast = index === sentences.length - 1;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.sentenceCard,
                    { backgroundColor: theme.input, borderColor: theme.border },
                    isSubmitted && isCorrect && styles.sentenceCardCorrect,
                  ]}
                >
                  <View style={styles.sentenceContent}>
                    <View style={styles.sentenceMetaRow}>
                      <Text style={[styles.sentenceOrder, { color: theme.textSecondary }]}>Sentence #{index + 1}</Text>
                      {/* Chỉ hiện nhãn vai trò câu sau khi xếp đúng */}
                      {isSubmitted && isCorrect && (
                        <View style={styles.roleBadge}>
                          <Text style={styles.roleBadgeText}>{item.role}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.sentenceText, { color: theme.text }]}>{item.text}</Text>
                  </View>

                  {/* Nút di chuyển Lên / Xuống */}
                  <View style={styles.controlsColumn}>
                    <TouchableOpacity
                      onPress={() => moveSentence(index, 'up')}
                      disabled={isFirst || (isSubmitted && isCorrect)}
                      style={[
                        styles.moveButton,
                        (isFirst || (isSubmitted && isCorrect)) &&
                          styles.moveButtonDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.moveButtonText,
                          (isFirst || (isSubmitted && isCorrect)) &&
                            styles.moveButtonTextDisabled,
                        ]}
                      >
                        ▲
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => moveSentence(index, 'down')}
                      disabled={isLast || (isSubmitted && isCorrect)}
                      style={[
                        styles.moveButton,
                        (isLast || (isSubmitted && isCorrect)) &&
                          styles.moveButtonDisabled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.moveButtonText,
                          (isLast || (isSubmitted && isCorrect)) &&
                            styles.moveButtonTextDisabled,
                        ]}
                      >
                        ▼
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Thông báo kết quả */}
          {isSubmitted && (
            <View
              style={[
                styles.feedbackBanner,
                isCorrect ? styles.feedbackSuccess : styles.feedbackError,
              ]}
            >
              <Text
                style={[
                  styles.feedbackText,
                  isCorrect
                    ? styles.feedbackTextSuccess
                    : styles.feedbackTextError,
                ]}
              >
                {isCorrect
                  ? '🎉 Correct! You have arranged the paragraph in the correct IELTS structure.'
                  : '❌ Not quite right. Try rearranging the sentences in a logical order!'}
              </Text>
            </View>
          )}

          {/* Các nút hành động */}
          <View style={styles.actionsContainer}>
            {!(isSubmitted && isCorrect) && (
              <TouchableOpacity
                style={styles.submitButton}
                activeOpacity={0.85}
                onPress={handleCheckAnswer}
              >
                <Text style={styles.buttonText}>Kiểm tra thứ tự</Text>
              </TouchableOpacity>
            )}

            {isSubmitted && isCorrect && puzzles.length > 1 && (
              <TouchableOpacity
                style={styles.nextButton}
                activeOpacity={0.85}
                onPress={handleNextPuzzle}
              >
                <Text style={styles.buttonText}>Bài tiếp theo →</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default ParagraphPuzzle;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  scrollContainer: {
    padding: 16,
    flexGrow: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#F1F5F9',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#334155',
  },
  errorText: {
    fontSize: 16,
    color: '#DC2626',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    },
    header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    },
    title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    },
    counterBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    },
    counterText: {
    color: '#1D4ED8',
    fontSize: 13,
    fontWeight: '700',
    },
    topicText: {
    fontSize: 15,
    color: '#334155',
    lineHeight: 22,
    marginBottom: 12,
    },
    boldText: {
    fontWeight: '700',
    color: '#0F172A',
    },
    structureHintBox: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 18,
    },
    structureHintText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    },
    structureHighlight: {
    fontWeight: '700',
    color: '#2563EB',
    },
    sentencesList: {
    gap: 12,
    marginBottom: 20,
    },
    sentenceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    gap: 12,
    },
    sentenceCardCorrect: {
    borderColor: '#22C55E',
    backgroundColor: '#F0FDF4',
    },
    sentenceContent: {
    flex: 1,
    },
    sentenceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    },
    sentenceOrder: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
    },
    roleBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    },
    roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
    },
    sentenceText: {
    fontSize: 15,
    color: '#1E293B',
    lineHeight: 22,
    },
    controlsColumn: {
    gap: 6,
    },
    moveButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    },
    moveButtonDisabled: {
    backgroundColor: '#F1F5F9',
    opacity: 0.4,
    },
    moveButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#334155',
    },
    moveButtonTextDisabled: {
    color: '#94A3B8',
    },
    feedbackBanner: {
    padding: 14,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    },
    feedbackSuccess: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
    },
    feedbackError: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    },
    feedbackText: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    },
    feedbackTextSuccess: {
    color: '#166534',
    },
    feedbackTextError: {
    color: '#991B1B',
    },
    actionsContainer: {
    gap: 10,
    },
    submitButton: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    },
    nextButton: {
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    },
    buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    },
});