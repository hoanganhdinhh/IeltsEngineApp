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
  const [topics, setTopics] = useState<Topic[]>([]);
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'RESULT'>('START');
  const [currentTopicIndex, setCurrentTopicIndex] = useState<number>(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const currentTopic = topics[currentTopicIndex];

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
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Currently loading questions from Firebase...</Text>
      </View>
    );
  }

  // Màn hình Lỗi hoặc không có dữ liệu
  if (loadError || topics.length === 0 || !currentTopic) {
    return (
      <View style={styles.centerScreen}>
        <Text style={styles.errorText}>
          {loadError || 'No Brainstorm Blink questions found in Firebase.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>BRAINSTORM BLINK</Text>
        <Text style={styles.headerSubtitle}>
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
            <View style={styles.instructionCard}>
              <Text style={styles.instructionTitle}>How to Play:</Text>
              <View style={styles.ruleItem}>
                <Text style={styles.ruleText}>
                  ⏱ System displays random{' '}
                  <Text style={styles.boldText}>IELTS Writing Task 2</Text> topics.
                </Text>
              </View>
              <View style={styles.ruleItem}>
                <Text style={styles.ruleText}>
                  🎯 You have a few seconds to quickly scan and select{' '}
                  <Text style={styles.boldText}>correct arguments (Ideas)</Text>.
                </Text>
              </View>
              <View style={styles.ruleItem}>
                <Text style={styles.ruleText}>
                  ❌ Warning: Choosing an option that is off-topic or weak will result in a score deduction!
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.8}
              onPress={startGame}
            >
              <Text style={styles.primaryButtonText}>Start</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MÀN HÌNH ĐANG CHƠI (PLAYING) */}
        {gameState === 'PLAYING' && (
          <View style={styles.playingContainer}>
            {/* Thanh trạng thái trận đấu */}
            <View style={styles.statusBar}>
              <View style={styles.topicInfo}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{currentTopic.type}</Text>
                </View>
                <Text style={styles.topicCounter}>
                  Topic: {currentTopicIndex + 1}/{topics.length}
                </Text>
              </View>

              <View style={styles.statsGroup}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Time left</Text>
                  <Text
                    style={[
                      styles.statValue,
                      timeLeft <= 10 ? styles.timeDanger : styles.timeSafe,
                    ]}
                  >
                    ⏱ {timeLeft}s
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Score</Text>
                  <Text style={[styles.statValue, styles.scoreValue]}>✨ {score}</Text>
                </View>
              </View>
            </View>

            {/* Đề bài IELTS */}
            <View style={styles.questionCard}>
              <Text style={styles.questionLabel}>IELTS QUESTION:</Text>
              <Text style={styles.questionText}>{`"${currentTopic.question}"`}</Text>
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
                      isSelected ? styles.optionSelected : styles.optionUnselected,
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        isSelected ? styles.checkboxSelected : styles.checkboxUnselected,
                      ]}
                    >
                      {isSelected && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <Text
                      style={[
                        styles.optionText,
                        isSelected ? styles.optionTextSelected : styles.optionTextUnselected,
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
              style={styles.submitButton}
              activeOpacity={0.8}
              onPress={handleSubmit}
            >
              <Text style={styles.submitButtonText}>
                {currentTopicIndex + 1 < topics.length ? 'Submit & Next' : 'Finish Game'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MÀN HÌNH KẾT QUẢ (RESULT) */}
        {gameState === 'RESULT' && (
          <View style={styles.resultContainer}>
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>🎉 Game Over!</Text>
              <Text style={styles.resultSubtitle}>Your Final Score</Text>
              <Text style={styles.finalScore}>✨ {score}</Text>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.8}
              onPress={startGame}
            >
              <Text style={styles.primaryButtonText}>Play Again</Text>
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
    backgroundColor: '#0f172a',
  },
  centerScreen: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    },
    loadingText: {
    color: '#f1f5f9',
    marginTop: 12,
    fontSize: 16,
    },
    errorText: {
    color: '#fb7185',
    fontSize: 16,
    textAlign: 'center',
    },
    header: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    },
    headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 1.5,
    },
    headerSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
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
    backgroundColor: '#1e293b',
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    width: '100%',
    },
    instructionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#34d399',
    marginBottom: 14,
    },
    ruleItem: {
    marginBottom: 12,
    },
    ruleText: {
    color: '#cbd5e1',
    fontSize: 15,
    lineHeight: 22,
    },
    boldText: {
    fontWeight: '700',
    color: '#ffffff',
    },
    primaryButton: {
    backgroundColor: '#f59e0b',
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
    color: '#ffffff',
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
    backgroundColor: '#1e293b',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    },
    topicInfo: {
    flex: 1,
    gap: 6,
    },
    badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    },
    badgeText: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    },
    topicCounter: {
    color: '#94a3b8',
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
    color: '#94a3b8',
    },
    statValue: {
    fontSize: 20,
    fontWeight: '900',
    },
    timeSafe: {
    color: '#34d399',
    },
    timeDanger: {
    color: '#f43f5e',
    },
    scoreValue: {
    color: '#fbbf24',
    },
    questionCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    padding: 18,
    borderRadius: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
    },
    questionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 1.2,
    marginBottom: 8,
    },
    questionText: {
    fontSize: 17,
    fontWeight: '500',
    fontStyle: 'italic',
    color: '#f1f5f9',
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
    optionUnselected: {
    backgroundColor: 'rgba(30, 41, 59, 0.4)',
    borderColor: '#334155',
    },
    optionSelected: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#fbbf24',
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
    checkboxUnselected: {
    borderColor: '#64748b',
    },
    checkboxSelected: {
    borderColor: '#fbbf24',
    backgroundColor: '#f59e0b',
    },
    checkmark: {
    color: '#0f172a',
    fontWeight: '900',
    fontSize: 13,
    },
    optionText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    },
    optionTextUnselected: {
    color: '#cbd5e1',
    },
    optionTextSelected: {
    color: '#fde68a',
    },
    submitButton: {
    backgroundColor: '#10b981',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
    },
    submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    },
    resultContainer: {
    alignItems: 'center',
    gap: 24,
    },
    resultCard: {
    backgroundColor: '#1e293b',
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    width: '100%',
    },
    resultTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 8,
    },
    resultSubtitle: {
    fontSize: 16,
    color: '#94a3b8',
    marginBottom: 12,
    },
    finalScore: {
    fontSize: 42,
    fontWeight: '900',
    color: '#fbbf24',
    },
});