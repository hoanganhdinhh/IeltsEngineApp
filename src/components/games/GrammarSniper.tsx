import { useTheme } from '../../hooks/use-theme';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig';
import { collection, getDocs } from 'firebase/firestore';

type Word =
  | {
      id: number;
      text: string;
      isWrong: false;
    }
  | {
      id: number;
      text: string;
      isWrong: true;
      correctText: string;
      errorType?: string;
      explanation?: string;
    };

type ShotStatus = 'correct' | 'wrong';
type ShotWords = Record<number, ShotStatus>;

type Level = {
  id: number;
  sentence: Word[];
};

export default function GrammarSniper() {
  const theme = useTheme();
  const [questions, setQuestions] = useState<Level[]>([]);
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(3);
  const [currentLevel, setCurrentLevel] = useState(0);
  const [translateX, setTranslateX] = useState(350);
  const [shotWords, setShotWords] = useState<ShotWords>({});
  const [gameOver, setGameOver] = useState(false);
  const [gameWin, setGameWin] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Đo kích thước thực tế trên thiết bị để tính tọa độ chạy chữ
  const [arenaWidth, setArenaWidth] = useState(350);
  const [sentenceWidth, setSentenceWidth] = useState(600);

  const requestRef = useRef<number | null>(null);
  const positionRef = useRef(350);
  const levelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentSentence = questions[currentLevel]?.sentence || [];

  // Lấy dữ liệu trực tiếp từ Firebase (không seed)
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'GrammarSniperGame'));
        const data = snapshot.docs
          .map((doc) => ({
            ...doc.data(),
            id: Number(doc.data().id),
          }))
          .sort((first, second) => first.id - second.id);

        setQuestions(data as Level[]);
      } catch (error) {
        console.error('Error loading Grammar Sniper questions from Firebase:', error);
        setLoadError('Unable to load Grammar Sniper questions from Firebase.');
      } finally {
        setLoading(false);
      }
    };

    fetchQuestions();
  }, []);

  const totalErrorsInSentence = currentSentence.filter((w) => w.isWrong).length;
  const correctShotsCount = Object.values(shotWords).filter(
    (status) => status === 'correct'
  ).length;
  const levelComplete =
    correctShotsCount === totalErrorsInSentence && totalErrorsInSentence > 0;

  // Hiệu ứng chạy chữ từ phải qua trái
  useEffect(() => {
    if (loading || questions.length === 0 || gameOver || gameWin || levelComplete) {
      return;
    }

    const animate = () => {
      const nextPosition = positionRef.current - 1.6; // Tốc độ chạy chữ (px/frame)

      if (nextPosition <= -sentenceWidth) {
        positionRef.current = arenaWidth;
        setTranslateX(arenaWidth);
        setHp((prevHp) => {
          if (prevHp <= 1) {
            setGameOver(true);
            return 0;
          }
          return prevHp - 1;
        });
        setShotWords({});
        setExplanation('You missed the error in this question!');
      } else {
        positionRef.current = nextPosition;
        setTranslateX(nextPosition);
      }

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current !== null) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [
    loading,
    questions.length,
    currentLevel,
    gameOver,
    gameWin,
    levelComplete,
    arenaWidth,
    sentenceWidth,
  ]);

  // Chuyển sang câu tiếp theo sau 2 giây khi bắn hết lỗi
  useEffect(() => {
    if (levelComplete && !gameOver && !gameWin) {
      if (currentLevel + 1 < questions.length) {
        levelTimeoutRef.current = setTimeout(() => {
          setCurrentLevel((prev) => prev + 1);
          setShotWords({});
          positionRef.current = arenaWidth;
          setTranslateX(arenaWidth);
          setExplanation('');
        }, 2000);
      }

      return () => {
        if (levelTimeoutRef.current !== null) {
          clearTimeout(levelTimeoutRef.current);
        }
      };
    }
  }, [levelComplete, gameOver, gameWin, currentLevel, questions.length, arenaWidth]);

  // Xử lý khi người chơi chạm ("bắn") vào một từ
  const handleSnipe = (word: Word) => {
    if (gameOver || gameWin || shotWords[word.id]) return;

    if (word.isWrong) {
      setScore((prev) => prev + 100);
      setShotWords((prev) => ({ ...prev, [word.id]: 'correct' }));

      const detail = word.explanation || word.errorType || 'Grammar error';
      setExplanation(
        `🎯 Correct! Error: ${detail} -> Edit: "${word.correctText}"`
      );

      if (correctShotsCount + 1 === totalErrorsInSentence) {
        if (currentLevel + 1 < questions.length) {
          setExplanation(
            'Congratulations! You have fixed all the errors in this sentence.'
          );
        } else {
          setGameWin(true);
        }
      }
    } else {
      setShotWords((prev) => ({ ...prev, [word.id]: 'wrong' }));
      setExplanation(`❌ You missed! "${word.text}" has no error.`);
      setHp((prev) => {
        if (prev <= 1) {
          setGameOver(true);
          return 0;
        }
        return prev - 1;
      });
    }
  };

  const restartGame = () => {
    setScore(0);
    setHp(3);
    setCurrentLevel(0);
    positionRef.current = arenaWidth;
    setTranslateX(arenaWidth);
    setShotWords({});
    setGameOver(false);
    setGameWin(false);
    setExplanation('');
  };

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color="#fbbf24" />
        <Text style={styles.loadingText}>
          Currently loading questions from Firebase...
        </Text>
      </View>
    );
  }

  if (loadError || questions.length === 0) {
    return (
      <View style={styles.centerScreen}>
        <Text style={styles.errorText}>
          {loadError || 'No Grammar Sniper questions found in Firebase.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* HUD Bar (Thông tin điểm số, HP, câu hiện tại) */}
      <View style={styles.hudContainer}>
        <View style={styles.hudHeader}>
          <Text style={styles.title}>🎯 GRAMMAR SNIPER</Text>
          <Text style={styles.subtitle}>Tap the grammar mistake before it escapes!</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBadge}>
            <Text style={styles.statLabel}>SCORE</Text>
            <Text style={styles.scoreText}>{score}</Text>
          </View>

          <View style={styles.statBadge}>
            <Text style={styles.statLabel}>HP</Text>
            <Text style={styles.hpText}>
              {'❤️'.repeat(hp)}
              {'🖤'.repeat(3 - hp)}
            </Text>
          </View>

          <View style={styles.statBadge}>
            <Text style={styles.statLabel}>QUESTION</Text>
            <Text style={styles.questionCountText}>
              {currentLevel + 1}/{questions.length}
            </Text>
          </View>
        </View>
      </View>

      {/* Trường bắn (Nơi chữ chạy từ phải qua trái) */}
      <View
        style={styles.arena}
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          setArenaWidth(width);
          positionRef.current = width;
          setTranslateX(width);
        }}
      >
        {/* Đường hồng tâm ngang giả lập */}
        <View style={styles.crosshairLineHorizontal} />
        <View style={styles.crosshairLineVertical} />

        {!gameOver && !gameWin && (
          <View
            onLayout={(e) => setSentenceWidth(e.nativeEvent.layout.width)}
            style={[
              styles.sentenceTrack,
              { transform: [{ translateX }] },
            ]}
          >
            {currentSentence.map((word) => {
              const status = shotWords[word.id];
              const displayText =
                status === 'correct' && word.isWrong ? word.correctText : word.text;

              return (
                <TouchableOpacity
                  key={word.id}
                  activeOpacity={0.7}
                  onPress={() => handleSnipe(word)}
                  style={[
                    styles.wordButton,
                    status === 'correct' && styles.wordCorrect,
                    status === 'wrong' && styles.wordWrong,
                  ]}
                >
                  <Text
                    style={[
                      styles.wordText,
                      status === 'correct' && styles.wordTextCorrect,
                      status === 'wrong' && styles.wordTextWrong,
                    ]}
                  >
                    {displayText}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Màn hình Game Over hoặc Game Win ngay trong khung */}
        {(gameOver || gameWin) && (
          <View style={styles.overlay}>
            <Text style={styles.overlayTitle}>
              {gameWin ? '🏆 VICTORY!' : '💥 GAME OVER!'}
            </Text>
            <Text style={styles.overlayScore}>Final Score: {score}</Text>
            <TouchableOpacity
              style={styles.restartButton}
              activeOpacity={0.8}
              onPress={restartGame}
            >
              <Text style={styles.restartButtonText}>↻ Play Again</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Khung giải thích lỗi ngữ pháp ở dưới */}
      <View style={styles.explanationBox}>
        <Text style={styles.explanationLabel}>EXPLANATION</Text>
        <Text style={styles.explanationText}>
          {explanation || 'Tap the incorrect word before it leaves the arena.'}
        </Text>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
container: {
flex: 1,
backgroundColor: '#111827', // gray-900
padding: 16,
justifyContent: 'space-between',
},
centerScreen: {
flex: 1,
backgroundColor: '#111827',
alignItems: 'center',
justifyContent: 'center',
padding: 24,
},
loadingText: {
color: '#ffffff',
marginTop: 12,
fontSize: 16,
},
errorText: {
color: '#f87171',
fontSize: 16,
textAlign: 'center',
},
// HUD
hudContainer: {
backgroundColor: '#1f2937', // gray-800
padding: 16,
borderRadius: 16,
borderWidth: 1,
borderColor: '#374151', // gray-700
gap: 14,
},
hudHeader: {
alignItems: 'center',
},
title: {
fontSize: 22,
fontWeight: '800',
color: '#ffffff',
letterSpacing: 1.5,
},
subtitle: {
fontSize: 12,
color: '#9ca3af', // gray-400
marginTop: 4,
},
statsRow: {
flexDirection: 'row',
justifyContent: 'space-between',
gap: 8,
},
statBadge: {
flex: 1,
backgroundColor: '#111827',
paddingVertical: 8,
paddingHorizontal: 10,
borderRadius: 10,
alignItems: 'center',
borderWidth: 1,
borderColor: '#374151',
},
statLabel: {
fontSize: 10,
fontWeight: '700',
color: '#9ca3af',
marginBottom: 2,
},
scoreText: {
fontSize: 18,
fontWeight: '800',
color: '#4ade80', // green-400
},
hpText: {
fontSize: 16,
},
questionCountText: {
fontSize: 18,
fontWeight: '800',
color: '#60a5fa', // blue-400
},
// Arena
arena: {
flex: 1,
maxHeight: 280,
backgroundColor: '#020617', // slate-950
borderRadius: 20,
borderWidth: 3,
borderColor: '#1e293b', // slate-800
overflow: 'hidden',
justifyContent: 'center',
position: 'relative',
},
crosshairLineHorizontal: {
position: 'absolute',
left: 0,
right: 0,
height: 1,
backgroundColor: 'rgba(16, 185, 129, 0.25)',
},
crosshairLineVertical: {
position: 'absolute',
top: 0,
bottom: 0,
left: '50%',
width: 1,
backgroundColor: 'rgba(16, 185, 129, 0.25)',
},
sentenceTrack: {
position: 'absolute',
flexDirection: 'row',
alignItems: 'center',
gap: 10,
},
wordButton: {
paddingHorizontal: 12,
paddingVertical: 8,
borderRadius: 10,
backgroundColor: 'rgba(30, 41, 59, 0.6)',
borderWidth: 1,
borderColor: 'transparent',
},
wordCorrect: {
backgroundColor: '#16a34a', // green-600
borderColor: '#4ade80',
},
wordWrong: {
backgroundColor: '#dc2626', // red-600
borderColor: '#f87171',
},
wordText: {
fontSize: 24,
fontWeight: '600',
color: '#e5e7eb', // gray-200
},
wordTextCorrect: {
color: '#ffffff',
fontWeight: '800',
},
wordTextWrong: {
color: '#ffffff',
},
// Overlay
overlay: {
...StyleSheet.absoluteFill,
backgroundColor: 'rgba(2, 6, 23, 0.9)',
alignItems: 'center',
justifyContent: 'center',
padding: 20,
zIndex: 10,
},
overlayTitle: {
fontSize: 28,
fontWeight: '900',
color: '#fbbf24',
marginBottom: 8,
},
overlayScore: {
fontSize: 18,
color: '#ffffff',
marginBottom: 20,
},
restartButton: {
backgroundColor: '#f59e0b',
paddingHorizontal: 28,
paddingVertical: 14,
borderRadius: 12,
},
restartButtonText: {
color: '#111827',
fontSize: 16,
fontWeight: '800',
},
// Explanation Box
explanationBox: {
backgroundColor: '#1f2937',
padding: 16,
borderRadius: 14,
borderLeftWidth: 4,
borderLeftColor: '#f59e0b',
minHeight: 84,
justifyContent: 'center',
},
explanationLabel: {
fontSize: 11,
fontWeight: '700',
color: '#fbbf24',
letterSpacing: 1,
marginBottom: 4,
},
explanationText: {
fontSize: 15,
color: '#f3f4f6',
lineHeight: 22,
},
});