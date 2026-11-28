import { useTheme } from '../../hooks/use-theme';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig';
import { collection, getDocs } from 'firebase/firestore';

// Định nghĩa kiểu dữ liệu TypeScript
interface Option {
  id: string;
  text: string;
  type: string;
  isCorrect: boolean;
}

interface Topic {
  id: number;
  question: string;
  type: string;
  duration: number;
  options: Option[];
  requiredCorrectCount: number;
}

export default function BrainstormBlink() {
  const theme = useTheme();
  const isDark = theme.background === '#0d1822';
  const [topics, setTopics] = useState<Topic[]>([]);
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'RESULT'>('START');
  const [currentTopicIndex, setCurrentTopicIndex] = useState<number>(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const currentTopic = topics[currentTopicIndex];
  const timeColors = isDark
    ? { safe: '#6ee7b7', danger: '#fda4af' }
    : { safe: '#047857', danger: '#be123c' };
  const timeColor = timeLeft <= 10 ? timeColors.danger : timeColors.safe;

  // Lấy dữ liệu trực tiếp từ Firestore
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, 'BrainstormBlinkGame'));
        const data = querySnapshot.docs
          .map((doc) => ({
            ...doc.data(),
            id: Number(doc.data().id),
          }))
          .sort((first, second) => first.id - second.id);

        setTopics(data as Topic[]);
      } catch (err) {
        console.error('Error loading Brainstorm Blink questions from Firebase:', err);
        setLoadError('Unable to load Brainstorm Blink questions from Firebase.');
      } finally {
        setLoading(false);
      }
    };

    fetchQuestions();
  }, []);

  // Bộ đếm ngược thời gian
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    if (timeLeft <= 0) {
      handleTimeOut();
      return;
    }

    const timer = setTimeout(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [timeLeft, gameState]);

  const startGame = () => {
    setGameState('PLAYING');
    setCurrentTopicIndex(0);
    setScore(0);
    initRound(0);
  };

  const initRound = (index: number) => {
    setSelectedIds([]);
    setTimeLeft(topics[index].duration);
  };

  const handleOptionClick = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleTimeOut = () => {
    handleSubmit();
  };

  const handleSubmit = () => {
    let correctSelections = 0;
    let wrongSelections = 0;

    selectedIds.forEach((id) => {
      const option = currentTopic.options.find((opt) => opt.id === id);
      if (option && option.isCorrect) {
        correctSelections++;
      } else {
        wrongSelections++;
      }
    });

    const roundScore = Math.max(0, correctSelections - wrongSelections);
    setScore((prev) => prev + roundScore);

    if (currentTopicIndex + 1 < topics.length) {
      setCurrentTopicIndex((prev) => prev + 1);
      initRound(currentTopicIndex + 1);
    } else {
      setGameState('RESULT');
    }
  };

  // Màn hình Loading
  if (loading) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
          Currently loading questions from Firebase...
        </Text>
      </View>
    );
  }

  // Màn hình Lỗi hoặc không có dữ liệu
  if (loadError || topics.length === 0 || !currentTopic) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorText, { color: theme.text }]}>
          {loadError || 'No Brainstorm Blink questions found in Firebase.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>BRAINSTORM BLINK</Text>
        <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
          Instant Idea Generation for IELTS Writing Task 2
        </Text>
      </View>

      {/* Main Content */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* MÀN HÌNH BẮT ĐẦU (START) */}
        {gameState === 'START' && (
          <View style={styles.startContainer}>
            <View style={[
              styles.instructionCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              <Text style={[styles.instructionTitle, { color: theme.primary }]}>How to Play:</Text>
              <View style={styles.ruleItem}>
                <Text style={[styles.ruleText, { color: theme.textSecondary }]}>
                  ⏱ System displays random{' '}
                  <Text style={[styles.boldText, { color: theme.text }]}>IELTS Writing Task 2</Text> topics.
                </Text>
              </View>
              <View style={styles.ruleItem}>
                <Text style={[styles.ruleText, { color: theme.textSecondary }]}>
                  🎯 You have a few seconds to quickly scan and select{' '}
                  <Text style={[styles.boldText, { color: theme.text }]}>correct arguments (Ideas)</Text>.
                </Text>
              </View>
              <View style={styles.ruleItem}>
                <Text style={[styles.ruleText, { color: theme.textSecondary }]}>
                  ❌ Warning: Choosing an option that is off-topic or weak will result in a score deduction!
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
              onPress={startGame}
            >
              <Text style={[styles.primaryButtonText, { color: theme.background }]}>Start</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MÀN HÌNH ĐANG CHƠI (PLAYING) */}
        {gameState === 'PLAYING' && (
          <View style={styles.playingContainer}>
            {/* Thanh trạng thái trận đấu */}
            <View style={[
              styles.statusBar,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              <View style={styles.topicInfo}>
                <View style={[styles.badge, { backgroundColor: theme.backgroundSelected }]}>
                  <Text style={[styles.badgeText, { color: theme.primary }]}>{currentTopic.type}</Text>
                </View>
                <Text style={[styles.topicCounter, { color: theme.textSecondary }]}>
                  Topic: {currentTopicIndex + 1}/{topics.length}
                </Text>
              </View>

              <View style={styles.statsGroup}>
                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Time left</Text>
                  <Text style={[styles.statValue, { color: timeColor }]}>
                    ⏱ {timeLeft}s
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Score</Text>
                  <Text style={[styles.statValue, { color: theme.primary }]}>✨ {score}</Text>
                </View>
              </View>
            </View>

            {/* Đề bài IELTS */}
            <View style={[
              styles.questionCard,
              { backgroundColor: theme.backgroundElement, borderLeftColor: theme.primary },
            ]}>
              <Text style={[styles.questionLabel, { color: theme.primary }]}>IELTS QUESTION:</Text>
              <Text style={[styles.questionText, { color: theme.text }]}>{`"${currentTopic.question}"`}</Text>
            </View>

            {/* Danh sách các luận điểm (Options) */}
            <View style={styles.optionsList}>
              {currentTopic.options.map((option) => {
                const isSelected = selectedIds.includes(option.id);
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.75}
                    onPress={() => handleOptionClick(option.id)}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor: isSelected ? theme.backgroundSelected : theme.backgroundElement,
                        borderColor: isSelected ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: isSelected ? theme.primary : theme.textSecondary,
                          backgroundColor: isSelected ? theme.primary : 'transparent',
                        },
                      ]}
                    >
                      {isSelected && (
                        <Text style={[styles.checkmark, { color: theme.background }]}>✓</Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.optionText,
                        { color: theme.text },
                      ]}
                    >
                      {option.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Nút nộp bài / qua câu */}
            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
              onPress={handleSubmit}
            >
              <Text style={[styles.submitButtonText, { color: theme.background }]}>
                {currentTopicIndex + 1 < topics.length ? 'Submit & Next' : 'Finish Game'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MÀN HÌNH KẾT QUẢ (RESULT) */}
        {gameState === 'RESULT' && (
          <View style={styles.resultContainer}>
            <View style={[
              styles.resultCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
              <Text style={[styles.resultTitle, { color: theme.text }]}>🎉 Game Over!</Text>
              <Text style={[styles.resultSubtitle, { color: theme.textSecondary }]}>Your Final Score</Text>
              <Text style={[styles.finalScore, { color: theme.primary }]}>✨ {score}</Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.primary }]}
              activeOpacity={0.8}
              onPress={startGame}
            >
              <Text style={[styles.primaryButtonText, { color: theme.background }]}>Play Again</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  startContainer: {
    alignItems: 'center',
    gap: 24,
  },
  instructionCard: {
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    width: '100%',
  },
  instructionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 14,
  },
  ruleItem: {
    marginBottom: 12,
  },
  ruleText: {
    fontSize: 15,
    lineHeight: 22,
  },
  boldText: {
    fontWeight: '700',
  },
  primaryButton: {
    paddingVertical: 16,
    paddingHorizontal: 36,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  primaryButtonText: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  playingContainer: {
    gap: 18,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  topicInfo: {
    flex: 1,
    gap: 6,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  topicCounter: {
    fontSize: 13,
  },
  statsGroup: {
    flexDirection: 'row',
    gap: 16,
  },
  statBox: {
    alignItems: 'flex-end',
  },
  statLabel: {
    fontSize: 11,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  questionCard: {
    padding: 18,
    borderRadius: 16,
    borderLeftWidth: 4,
  },
  questionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  questionText: {
    fontSize: 17,
    fontWeight: '500',
    fontStyle: 'italic',
    lineHeight: 25,
  },
  optionsList: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkmark: {
    fontWeight: '900',
    fontSize: 13,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  submitButton: {
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  resultContainer: {
    alignItems: 'center',
    gap: 24,
  },
  resultCard: {
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    width: '100%',
  },
  resultTitle: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  resultSubtitle: {
    fontSize: 16,
    marginBottom: 12,
  },
  finalScore: {
    fontSize: 42,
    fontWeight: '900',
  },
});