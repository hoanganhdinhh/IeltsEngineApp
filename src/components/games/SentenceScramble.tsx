import { useTheme } from '../../hooks/use-theme';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig'; // Import trực tiếp biến db từ file cấu hình Firebase của bạn
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import { CheckCircle, AlertCircle, RefreshCw, Award } from 'lucide-react-native';
import ConfettiCannon from 'react-native-confetti-cannon';

// Định nghĩa cấu trúc Document trên Firestore
interface QuestionItem {
  id: string;
  type: string;
  correctOrder: string[];
}

type GameStatus = 'playing' | 'correct' | 'incorrect';

const shuffleArray = <T,>(array: T[]): T[] => {
  return [...array].sort(() => Math.random() - 0.5);
};

export default function SentenceScramble() {
  const theme = useTheme();
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(0);
  const [wordsPool, setWordsPool] = useState<string[]>([]);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [gameStatus, setGameStatus] = useState<GameStatus>('playing');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  const confettiRef = useRef<ConfettiCannon | null>(null);
  const sentenceData: QuestionItem | undefined = questions[currentLevel];

  const initializeLevel = (question?: QuestionItem) => {
    if (!question || !question.correctOrder) return;
    setWordsPool(shuffleArray<string>(question.correctOrder));
    setSelectedWords([]);
    setGameStatus('playing');
  };

  useEffect(() => {
    // Kết nối trực tiếp tới collection 'SentenceScrambleGame' trên Firestore
    const collectionRef = collection(db, 'SentenceScrambleGame');

    // Sử dụng onSnapshot để lắng nghe dữ liệu real-time từ Firebase
    const unsubscribe = onSnapshot(
      collectionRef,
      (querySnapshot) => {
        const data: QuestionItem[] = querySnapshot.docs
          .map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<QuestionItem, 'id'>),
          }))
          // Sắp xếp theo ID tăng dần (1, 2, 3...)
          .sort((first, second) => Number(first.id) - Number(second.id));

        setQuestions(data);
        
        // Khởi tạo màn chơi đầu tiên nếu chưa có dữ liệu trước đó
        if (data.length > 0) {
          initializeLevel(data[0]);
        }
        setLoading(false);
      },
      (err) => {
        console.error('Lỗi kết nối trực tiếp Firebase:', err);
        setLoadError('Error loading questions from Firebase.');
        setLoading(false);
      }
    );

    // Hủy lắng nghe khi thoát màn hình
    return () => unsubscribe();
  }, []);

  // Chạm từ ở kho dưới -> Đưa lên khung đáp án
  const handleSelectWord = (word: string, index: number) => {
    if (gameStatus === 'correct') return;
    const newPool = [...wordsPool];
    newPool.splice(index, 1);
    setWordsPool(newPool);
    setSelectedWords((prev) => [...prev, word]);
    setGameStatus('playing');
  };

  // Chạm từ ở khung đáp án -> Trả về kho dưới
  const handleDeselectWord = (word: string, index: number) => {
    if (gameStatus === 'correct') return;
    const newSelected = [...selectedWords];
    newSelected.splice(index, 1);
    setSelectedWords(newSelected);
    setWordsPool((prev) => [...prev, word]);
    setGameStatus('playing');
  };

  // Kiểm tra đáp án
  const checkAnswer = () => {
    if (!sentenceData) return;

    const userSentence = selectedWords.join(' ');
    const correctSentence = sentenceData.correctOrder.join(' ');

    if (userSentence === correctSentence) {
      setGameStatus('correct');
      confettiRef.current?.start();
    } else {
      setGameStatus('incorrect');
    }
  };

  // Chuyển sang câu tiếp theo
  const nextLevel = () => {
    if (currentLevel < questions.length - 1) {
      const nextIndex = currentLevel + 1;
      setCurrentLevel(nextIndex);
      initializeLevel(questions[nextIndex]);
    } else {
      Alert.alert(
        'Chúc mừng!',
        'Bạn đã hoàn thành tất cả các câu hỏi!',
        [
          {
            text: 'Chơi lại từ đầu',
            onPress: () => {
              setCurrentLevel(0);
              initializeLevel(questions[0]);
            },
          },
        ]
      );
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (loadError || !sentenceData) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>
          {loadError || 'No question data available.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header */}
        <View>
          <View style={styles.headerRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Topic: {sentenceData.type}</Text>
            </View>
            <Text style={[styles.levelText, { color: theme.textSecondary }]}>
              Level: {currentLevel + 1}/{questions.length}
            </Text>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>
            Tap the words below to arrange them into a complete sentence.
          </Text>
        </View>

        {/* KHUNG ĐÁP ÁN */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text }]}>Your Answer:</Text>
          <View style={[
            styles.answerBox,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
            {selectedWords.length === 0 ? (
              <Text style={[styles.placeholderText, { color: theme.textSecondary }]}>
                Tap the words below to arrange them into a complete sentence.
              </Text>
            ) : (
              selectedWords.map((word, index) => (
                <TouchableOpacity
                  key={`sel-${word}-${index}`}
                  style={styles.selectedWordChip}
                  onPress={() => handleDeselectWord(word, index)}
                >
                  <Text style={styles.selectedWordText}>{word}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* KHO MẢNH GHÉP */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text }]}>Choice Pool:</Text>
          <View style={[
            styles.poolBox,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
            {wordsPool.map((word, index) => (
              <TouchableOpacity
                key={`pool-${word}-${index}`}
                style={[
                  styles.poolWordChip,
                  { backgroundColor: theme.input, borderColor: theme.border },
                ]}
                onPress={() => handleSelectWord(word, index)}
              >
                <Text style={[styles.poolWordText, { color: theme.text }]}>{word}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* THÔNG BÁO & NÚT ĐIỀU KHIỂN */}
        <View style={styles.footer}>
          {gameStatus === 'correct' && (
            <View style={styles.successBanner}>
              <CheckCircle color="#16A34A" size={24} />
              <Text style={styles.successText}>Correct!</Text>
            </View>
          )}

          {gameStatus === 'incorrect' && (
            <View style={styles.errorBanner}>
              <AlertCircle color="#DC2626" size={24} />
              <Text style={styles.errorBannerText}>
                Incorrect! Try again.
              </Text>
            </View>
          )}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => initializeLevel(sentenceData)}
            >
              <RefreshCw color="#475569" size={20} />
              <Text style={styles.resetButtonText}>Reset</Text>
            </TouchableOpacity>

            {gameStatus === 'correct' ? (
              <TouchableOpacity style={styles.nextButton} onPress={nextLevel}>
                <Award color="#FFFFFF" size={20} />
                <Text style={styles.primaryButtonText}>Next Question</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.checkButton,
                  selectedWords.length === 0 && styles.disabledButton,
                ]}
                onPress={checkAnswer}
                disabled={selectedWords.length === 0}
              >
                <Text style={styles.primaryButtonText}>Check</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Hiệu ứng pháo hoa */}
      <ConfettiCannon
        count={80}
        origin={{ x: -10, y: 0 }}
        autoStart={false}
        ref={confettiRef}
        fadeOut={true}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    padding: 20,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: {
    color: '#1E40AF',
    fontSize: 13,
    fontWeight: '600',
  },
  levelText: {
    color: '#4B5563',
    fontWeight: '600',
    fontSize: 15,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 20,
  },
  section: {
    marginBottom: 24,
    },
    sectionLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 8,
    },
    answerBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 16,
    minHeight: 100,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 12,
    },
    placeholderText: {
    color: '#94A3B8',
    fontStyle: 'italic',
    fontSize: 14,
    },
    selectedWordChip: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    elevation: 2,
    },
    selectedWordText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
    },
    poolBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 16,
    minHeight: 100,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    },
    poolWordChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    elevation: 1,
    },
    poolWordText: {
    color: '#1E293B',
    fontWeight: '600',
    fontSize: 15,
    },
    footer: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 16,
    },
    successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    },
    successText: {
    color: '#15803D',
    fontWeight: '600',
    fontSize: 15,
    },
    errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    },
    errorBannerText: {
    color: '#B91C1C',
    fontWeight: '600',
    fontSize: 15,
    },
    buttonRow: {
    flexDirection: 'row',
    gap: 12,
    },
    resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    },
    resetButtonText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 15,
    },
    checkButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    },
    nextButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    },
    disabledButton: {
    backgroundColor: '#93C5FD',
    },
    primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
    },
});