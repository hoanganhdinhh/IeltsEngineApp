import { useTheme } from '../../hooks/use-theme';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Modal,
  Pressable,
} from 'react-native';
import type { ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig';
import { collection, onSnapshot } from 'firebase/firestore';

// Định nghĩa cấu trúc câu hỏi từ Firestore
interface LinkerQuestion {
  id: number;
  topic: string;
  sentences: string[];
  options: string[];
  correctAnswers: string[];
  explanations: string[];
}

export default function LinkerChainGame() {
  const theme = useTheme();
  const [questionsBank, setQuestionsBank] = useState<LinkerQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [isChecked, setIsChecked] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [gameFinished, setGameFinished] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  // State quản lý Modal chọn từ cho ô trống đang bấm
  const [activeBlankIdx, setActiveBlankIdx] = useState<number | null>(null);

  // Lấy dữ liệu trực tiếp từ Firestore collection 'LinkerChainGame'
  useEffect(() => {
    const collectionRef = collection(db, 'LinkerChainGame');

    const unsubscribe = onSnapshot(
      collectionRef,
      (snapshot) => {
        const data: LinkerQuestion[] = snapshot.docs
          .map((doc) => {
            const rawData = doc.data();
            return {
              ...(rawData as Omit<LinkerQuestion, 'id'>),
              id: Number(rawData.id ?? doc.id),
            };
          })
          .sort((first, second) => first.id - second.id);

        setQuestionsBank(data);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading Linker Chain questions from Firebase:', error);
        setLoadError('Không thể tải dữ liệu câu hỏi trực tiếp từ Firebase.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const currentQuestion: LinkerQuestion | undefined = questionsBank[currentIdx];

  // Xử lý khi chọn từ nối vào ô trống
  const handleSelectOption = (blankIdx: number, option: string) => {
    if (isChecked) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [blankIdx]: option,
    }));
    setActiveBlankIdx(null); // Đóng modal sau khi chọn
  };

  // Kiểm tra đáp án
  const handleCheck = () => {
    if (!currentQuestion) return;

    let allCorrect = true;
    currentQuestion.correctAnswers.forEach((correct, idx) => {
      if (selectedAnswers[idx] !== correct) {
        allCorrect = false;
      }
    });

    if (allCorrect) {
      setScore((prev) => prev + 1);
    }
    setIsChecked(true);
  };

  // Sang câu tiếp theo hoặc kết thúc game
  const handleNext = () => {
    setIsChecked(false);
    setSelectedAnswers({});

    if (currentIdx < questionsBank.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setGameFinished(true);
    }
  };

  // Chơi lại từ đầu
  const handleRestart = () => {
    setCurrentIdx(0);
    setSelectedAnswers({});
    setIsChecked(false);
    setScore(0);
    setGameFinished(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError || !currentQuestion) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
          <Text style={styles.errorText}>
            {loadError || 'No question data available.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const blankCount = currentQuestion.sentences.length - 1;
  const isAllFilled = Object.keys(selectedAnswers).length === blankCount;

  // Màn hình hoàn thành trò chơi
  if (gameFinished) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={styles.finishedContainer}>
          <Text style={[styles.finishedTitle, { color: theme.text }]}>Game Completed!</Text>
          <Text style={[styles.finishedSubtitle, { color: theme.textSecondary }]}>
            You have completed the Linking Words Chain game with a total score of:
          </Text>
          <Text style={styles.finalScore}>
            {score}/{questionsBank.length}
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={handleRestart}>
            <Text style={styles.primaryButtonText}>Play Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.container}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>IELTS COHERENCE & COHESION</Text>
            </View>
            <Text style={[styles.title, { color: theme.text }]}>Linker Chain</Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={[styles.questionCounter, { color: theme.textSecondary }]}>
              Question: {currentIdx + 1}/{questionsBank.length}
            </Text>
            <Text style={[styles.scoreText, { color: theme.primary }]}>Score: {score}</Text>
          </View>
        </View>

        {/* Gợi ý chủ đề */}
        <Text style={[styles.topicText, { color: theme.textSecondary }]}>
          Topic: {currentQuestion.topic}
        </Text>

        {/* Khung đoạn văn & Ô trống */}
        <View
          style={[
            styles.contextCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          {currentQuestion.sentences.map((sentence, idx) => {
            if (idx === 0) {
              return (
                <Text key={idx} style={[styles.paragraphText, { color: theme.text }]}>
                  {sentence}
                </Text>
              );
            }

            const blankIdx = idx - 1;
            const currentSelection = selectedAnswers[blankIdx];
            const isCorrect =
              currentSelection === currentQuestion.correctAnswers[blankIdx];
            const parts = sentence.split('_______');

            // Xác định màu sắc ô trống theo trạng thái
            let blankStyle: ViewStyle = styles.blankEmpty;
            let blankTextStyle = styles.blankTextEmpty;

            if (currentSelection && !isChecked) {
              blankStyle = styles.blankSelected;
              blankTextStyle = styles.blankTextSelected;
            } else if (isChecked && isCorrect) {
              blankStyle = styles.blankCorrect;
              blankTextStyle = styles.blankTextCorrect;
            } else if (isChecked && !isCorrect) {
              blankStyle = styles.blankIncorrect;
              blankTextStyle = styles.blankTextIncorrect;
            }

            return (
              <View key={idx} style={styles.sentenceRow}>
                <Text style={[styles.paragraphText, { color: theme.text }]}>{parts[0]}</Text>
                <TouchableOpacity
                  disabled={isChecked}
                  onPress={() => setActiveBlankIdx(blankIdx)}
                  style={[styles.blankBox, blankStyle]}
                >
                  <Text style={[styles.blankTextBase, blankTextStyle]}>
                    {currentSelection || '-- Select a word --'}
                  </Text>
                </TouchableOpacity>
                <Text style={[styles.paragraphText, { color: theme.text }]}>
                  {parts.slice(1).join('_______')}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Giải thích chi tiết sau khi nộp bài */}
        {isChecked && (
          <View
            style={[styles.explanationBox, { backgroundColor: theme.backgroundSelected }]}
          >
            <Text style={[styles.explanationTitle, { color: theme.text }]}>💡 Detailed Explanation:</Text>
            {currentQuestion.explanations.map((exp, i) => (
              <View key={i} style={styles.explanationItem}>
                <Text style={[styles.explanationPos, { color: theme.primary }]}>
                  Position {i + 1}:{' '}
                </Text>
                <Text style={[styles.explanationBody, { color: theme.textSecondary }]}>
                  The correct answer is{' '}
                  <Text style={[styles.boldText, { color: theme.text }]}>
                    {currentQuestion.correctAnswers[i]}
                  </Text>
                  . {exp}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Nút điều khiển */}
        <View style={styles.footer}>
          {!isChecked ? (
            <TouchableOpacity
              disabled={!isAllFilled}
              onPress={handleCheck}
              style={[
                styles.primaryButton,
                !isAllFilled && styles.disabledButton,
              ]}
            >
              <Text
                style={[
                  styles.primaryButtonText,
                  !isAllFilled && styles.disabledButtonText,
                ]}
              >
                Submit
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.primaryButtonText}>
                {currentIdx < questionsBank.length - 1
                  ? 'Continue'
                  : 'View Results'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Modal chọn từ nối thay thế thẻ <select> */}
      <Modal
        visible={activeBlankIdx !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveBlankIdx(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setActiveBlankIdx(null)}
        >
          <View
            style={[
              styles.modalContent,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              Select a linking word for position {(activeBlankIdx ?? 0) + 1}
            </Text>
            <View style={styles.optionsList}>
              {currentQuestion.options.map((opt) => {
                const isCurrent =
                  activeBlankIdx !== null &&
                  selectedAnswers[activeBlankIdx] === opt;

                return (
                  <TouchableOpacity
                    key={opt}
                    style={[
                      styles.optionItem,
                      {
                        backgroundColor: theme.input,
                        borderColor: theme.border,
                      },
                      isCurrent && styles.optionItemActive,
                      isCurrent && { backgroundColor: theme.backgroundSelected, borderColor: theme.primary },
                    ]}
                    onPress={() => {
                      if (activeBlankIdx !== null) {
                        handleSelectOption(activeBlankIdx, opt);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        { color: theme.text },
                        isCurrent && styles.optionTextActive,
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Pressable>
      </Modal>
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
},
centerContainer: {
flex: 1,
justifyContent: 'center',
alignItems: 'center',
padding: 24,
backgroundColor: '#F8FAFC',
},
loadingText: {
marginTop: 12,
fontSize: 16,
color: '#334155',
fontWeight: '600',
},
errorText: {
fontSize: 16,
color: '#DC2626',
textAlign: 'center',
},
header: {
flexDirection: 'row',
justifyContent: 'space-between',
alignItems: 'flex-start',
borderBottomWidth: 1,
borderBottomColor: '#E2E8F0',
paddingBottom: 14,
marginBottom: 16,
},
headerLeft: {
flex: 1,
},
badge: {
alignSelf: 'flex-start',
backgroundColor: '#E0E7FF',
paddingHorizontal: 10,
paddingVertical: 4,
borderRadius: 999,
marginBottom: 6,
},
badgeText: {
fontSize: 11,
fontWeight: '800',
color: '#3730A3',
},
title: {
fontSize: 24,
fontWeight: '900',
color: '#1E293B',
},
headerRight: {
alignItems: 'flex-end',
},
questionCounter: {
fontSize: 14,
color: '#64748B',
fontWeight: '600',
},
scoreText: {
fontSize: 15,
fontWeight: '800',
color: '#059669',
marginTop: 4,
},
topicText: {
fontSize: 14,
fontStyle: 'italic',
fontWeight: '600',
color: '#4F46E5',
marginBottom: 14,
},
contextCard: {
backgroundColor: '#FFFFFF',
padding: 18,
borderRadius: 14,
borderWidth: 1,
borderColor: '#E2E8F0',
marginBottom: 20,
gap: 14,
},
sentenceRow: {
flexDirection: 'row',
flexWrap: 'wrap',
},
paragraphText: {
fontSize: 17,
lineHeight: 28,
color: '#334155',
},
blankBox: {
paddingHorizontal: 12,
paddingVertical: 4,
borderRadius: 8,
borderWidth: 2,
marginHorizontal: 4,
transform: [{ translateY: 4 }],
},
blankTextBase: {
fontSize: 15,
fontWeight: '700',
},
blankEmpty: {
borderStyle: 'dashed',
borderColor: '#818CF8',
backgroundColor: '#EEF2FF',
},
blankTextEmpty: {
color: '#6366F1',
},
blankSelected: {
borderColor: '#4F46E5',
backgroundColor: '#FFFFFF',
},
blankTextSelected: {
color: '#4F46E5',
},
blankCorrect: {
borderColor: '#10B981',
backgroundColor: '#ECFDF5',
},
blankTextCorrect: {
color: '#047857',
},
blankIncorrect: {
borderColor: '#F43F5E',
backgroundColor: '#FFF1F2',
},
blankTextIncorrect: {
color: '#BE123C',
},
explanationBox: {
backgroundColor: '#FFFBEB',
borderWidth: 1,
borderColor: '#FDE68A',
borderRadius: 12,
padding: 16,
marginBottom: 20,
gap: 8,
},
explanationTitle: {
fontSize: 15,
fontWeight: '800',
color: '#78350F',
marginBottom: 4,
},
explanationItem: {
flexDirection: 'row',
flexWrap: 'wrap',
},
explanationPos: {
fontSize: 14,
fontWeight: '700',
color: '#4F46E5',
},
explanationBody: {
fontSize: 14,
color: '#334155',
lineHeight: 20,
flex: 1,
},
boldText: {
fontWeight: '800',
color: '#0F172A',
},
footer: {
alignItems: 'flex-end',
marginTop: 'auto',
},
primaryButton: {
backgroundColor: '#4F46E5',
paddingHorizontal: 28,
paddingVertical: 14,
borderRadius: 10,
width: '100%',
alignItems: 'center',
},
nextButton: {
backgroundColor: '#059669',
paddingHorizontal: 28,
paddingVertical: 14,
borderRadius: 10,
width: '100%',
alignItems: 'center',
},
disabledButton: {
backgroundColor: '#E2E8F0',
},
primaryButtonText: {
color: '#FFFFFF',
fontSize: 16,
fontWeight: '700',
},
disabledButtonText: {
color: '#94A3B8',
},
finishedContainer: {
flex: 1,
justifyContent: 'center',
alignItems: 'center',
padding: 24,
},
finishedTitle: {
fontSize: 30,
fontWeight: '900',
color: '#4F46E5',
marginBottom: 12,
},
finishedSubtitle: {
fontSize: 17,
color: '#475569',
textAlign: 'center',
marginBottom: 16,
},
finalScore: {
fontSize: 42,
fontWeight: '900',
color: '#059669',
marginBottom: 32,
},
modalBackdrop: {
flex: 1,
backgroundColor: 'rgba(15, 23, 42, 0.5)',
justifyContent: 'flex-end',
},
modalContent: {
backgroundColor: '#FFFFFF',
borderTopLeftRadius: 20,
borderTopRightRadius: 20,
padding: 24,
paddingBottom: 36,
},
modalTitle: {
fontSize: 17,
fontWeight: '800',
color: '#1E293B',
marginBottom: 16,
textAlign: 'center',
},
optionsList: {
gap: 10,
},
optionItem: {
paddingVertical: 14,
paddingHorizontal: 16,
borderRadius: 10,
borderWidth: 1.5,
borderColor: '#E2E8F0',
backgroundColor: '#F8FAFC',
alignItems: 'center',
},
optionItemActive: {
borderColor: '#4F46E5',
backgroundColor: '#EEF2FF',
},
optionText: {
fontSize: 16,
fontWeight: '700',
color: '#334155',
},
optionTextActive: {
color: '#4F46E5',
},
});