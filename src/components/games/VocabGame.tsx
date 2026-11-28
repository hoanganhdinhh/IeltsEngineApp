import { useTheme } from '../../hooks/use-theme';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig'; // Import biến db từ file firebase.ts của bạn
import { collection, onSnapshot } from 'firebase/firestore';

type VocabType = 'formal' | 'informal';

type VocabWord = {
  text: string;
  type: VocabType;
};

type Bubble = VocabWord & {
  id: number;
  x: number;
  y: number;
  speed: number;
  size: number;
};

export default function VocabGame() {
  const theme = useTheme();
  const isDark = theme.background === '#0d1822';
  const statusColors = isDark
    ? {
        success: { text: '#a7f3d0' },
        error: { text: '#fecdd3' },
      }
    : {
        success: { text: '#166534' },
        error: { text: '#991b1b' },
      };
  const [vocabBank, setVocabBank] = useState<VocabWord[]>([]);
  const [score, setScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  // Lưu kích thước thực tế của khung chơi game trên điện thoại
  const [gameAreaSize, setGameAreaSize] = useState<{ width: number; height: number }>({
    width: 350,
    height: 500,
  });

  const bubbleIdRef = useRef<number>(0);
  const bubblesRef = useRef<Bubble[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  const gameOverRef = useRef<boolean>(false);
  const livesRef = useRef<number>(3);

  // Lấy dữ liệu trực tiếp từ Firestore collection 'VocabGamequestions'
  useEffect(() => {
    const collectionRef = collection(db, 'VocabGamequestions');

    const unsubscribe = onSnapshot(
      collectionRef,
      (snapshot) => {
        const data: VocabWord[] = snapshot.docs
          .map((item) => item.data())
          .filter(
            (item): item is VocabWord =>
              typeof item.text === 'string' &&
              (item.type === 'formal' || item.type === 'informal')
          );

        setVocabBank(data);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading Vocab Game questions from Firebase:', error);
        setLoadError('Error loading Vocab Game questions from Firebase.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Đo kích thước khung game khi render trên thiết bị
  const handleGameAreaLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setGameAreaSize({ width, height });
  };

  const loseLife = () => {
    const nextLives = Math.max(0, livesRef.current - 1);
    livesRef.current = nextLives;
    setLives(nextLives);

    if (nextLives === 0) {
      gameOverRef.current = true;
      setGameOver(true);
    }
  };

  // Bắt đầu chơi
  const startGame = () => {
    if (vocabBank.length === 0) return;

    setScore(0);
    setLives(3);
    livesRef.current = 3;
    bubblesRef.current = [];
    setBubbles([]);
    setGameOver(false);
    gameOverRef.current = false;
    setGameStarted(true);
  };

  // Tạo bong bóng mới mỗi 1.2 giây
  useEffect(() => {
    if (!gameStarted || gameOver || vocabBank.length === 0) return;

    const spawnInterval = setInterval(() => {
      const { width, height } = gameAreaSize;
      if (width <= 0 || height <= 0) return;

      const randomWord = vocabBank[Math.floor(Math.random() * vocabBank.length)];
      const size = Math.min(85 + Math.random() * 25, width);

      const newBubble: Bubble = {
        id: bubbleIdRef.current++,
        text: randomWord.text,
        type: randomWord.type,
        x: Math.max(0, Math.random() * (width - size)), // Tránh tràn viền ngang
        y: height - size,
        speed: 1.5 + Math.random() * 2, // Tốc độ bay ngẫu nhiên
        size,
      };

      const nextBubbles = [...bubblesRef.current, newBubble];
      bubblesRef.current = nextBubbles;
      setBubbles(nextBubbles);
    }, 1200);

    return () => clearInterval(spawnInterval);
  }, [gameStarted, gameOver, vocabBank, gameAreaSize]);

  // Vòng lặp di chuyển bong bóng bay lên
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    const updatePosition = () => {
      const updatedBubbles: Bubble[] = [];
      let missedFormalBubbles = 0;

      for (const bubble of bubblesRef.current) {
        const nextY = bubble.y - bubble.speed;

        if (nextY < -bubble.size) {
          if (bubble.type === 'formal') {
            missedFormalBubbles += 1;
          }
          continue;
        }

        updatedBubbles.push({ ...bubble, y: nextY });
      }

      bubblesRef.current = updatedBubbles;
      setBubbles(updatedBubbles);

      for (let index = 0; index < missedFormalBubbles; index += 1) {
        loseLife();
      }

      if (!gameOverRef.current) {
        animationFrameRef.current = requestAnimationFrame(updatePosition);
      }
    };

    animationFrameRef.current = requestAnimationFrame(updatePosition);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [gameStarted, gameOver]);

  // Xử lý khi người chơi chạm vào bong bóng
  const handlePop = (id: number) => {
    if (gameOverRef.current) return;
    const bubble = bubblesRef.current.find((item) => item.id === id);
    if (!bubble) return;

    if (bubble.type === 'formal') {
      setScore((s) => s + 10);
    } else {
      loseLife();
    }

    const nextBubbles = bubblesRef.current.filter((item) => item.id !== id);
    bubblesRef.current = nextBubbles;
    setBubbles(nextBubbles);
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.text }]}>Loading...</Text>
      </View>
    );
  }

  if (loadError || vocabBank.length === 0) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.errorText, { color: statusColors.error.text }]}>
          {loadError || 'No vocab data available.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.container}>
        {/* Tiêu đề & Hướng dẫn */}
        <Text style={[styles.title, { color: theme.text }]}>ACADEMIC VOCAB POP</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Tap the bubble containing the word{' '}
          <Text style={[styles.formalHighlight, { color: statusColors.success.text }]}>
            Formal/Academic
          </Text>.{'\n'}
          Avoid the bubbles containing the word{' '}
          <Text style={[styles.informalHighlight, { color: statusColors.error.text }]}>
            Informal/Slang
          </Text>!
        </Text>

        {/* Bảng thông số */}
        <View
          style={[
            styles.statsBar,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.statText, { color: theme.text }]}>
            Score:{' '}
            <Text style={[styles.scoreValue, { color: isDark ? '#fbbf24' : '#8a5a00' }]}>
              {score}
            </Text>
          </Text>
          <Text style={[styles.statText, { color: theme.text }]}>
            Lives:{' '}
            <Text style={[styles.livesValue, { color: statusColors.error.text }]}>
              {'❤'.repeat(Math.max(0, lives))}
            </Text>
          </Text>
        </View>

        {/* Khu vực chơi game */}
        <View
          style={[
            styles.gameArea,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
          onLayout={handleGameAreaLayout}
        >
          {/* Màn hình Bắt đầu / Game Over */}
          {(!gameStarted || gameOver) && (
            <View
              style={[
                styles.overlay,
                {
                  backgroundColor: isDark
                    ? 'rgba(13, 24, 34, 0.9)'
                    : 'rgba(243, 246, 250, 0.94)',
                },
              ]}
            >
              {gameOver ? (
                <>
                  <Text
                    style={[
                      styles.gameOverTitle,
                      { color: statusColors.error.text },
                    ]}
                  >
                    Game Over
                  </Text>
                  <Text style={[styles.finalScoreText, { color: theme.text }]}>
                    Final Score:{' '}
                    <Text style={[styles.scoreValue, { color: isDark ? '#fbbf24' : '#8a5a00' }]}>
                      {score}
                    </Text>
                  </Text>
                </>
              ) : (
                <Text style={[styles.readyText, { color: theme.textSecondary }]}>
                  Ready to start?
                </Text>
              )}

              <TouchableOpacity
                style={[styles.startButton, { backgroundColor: theme.primary }]}
                activeOpacity={0.8}
                onPress={startGame}
              >
                <Text style={[styles.startButtonText, { color: theme.background }]}>
                  {gameOver ? 'Play Again' : 'Start Game'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Render các bong bóng */}
          {bubbles.map((bubble) => (
            <Pressable
              key={bubble.id}
              onPressIn={() => handlePop(bubble.id)}
              style={({ pressed }) => [
                styles.bubble,
                {
                  left: bubble.x,
                  top: bubble.y,
                  width: bubble.size,
                  height: bubble.size,
                  borderRadius: bubble.size / 2,
                  backgroundColor: isDark ? '#223747' : '#e9f2f8',
                  borderColor: isDark ? '#62a9d2' : '#17466a',
                  transform: [{ scale: pressed ? 0.88 : 1 }],
                },
              ]}
            >
              <Text style={[styles.bubbleText, { color: theme.text }]} numberOfLines={2}>
                {bubble.text}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A', // slate-900
  },
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    color: '#F87171', // red-400
    fontSize: 16,
    textAlign: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8', // slate-400
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 14,
  },
  formalHighlight: {
    color: '#34D399', // emerald-400
    fontWeight: '700',
  },
  informalHighlight: {
    color: '#FB7185', // rose-400
    fontWeight: '700',
  },
  statsBar: {
    flexDirection: 'row',
    gap: 28,
    backgroundColor: '#1E293B', // slate-800
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#334155', // slate-700
    marginBottom: 14,
  },
  statText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  scoreValue: {
    color: '#FACC15', // yellow-400
    fontWeight: '800',
  },
  livesValue: {
    color: '#F43F5E', // rose-500
  },
  gameArea: {
    flex: 1,
    width: '100%',
    backgroundColor: '#020617', // slate-950
    borderWidth: 2,
    borderColor: '#334155', // slate-700
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    },
    overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 10,
    },
    gameOverTitle: {
    fontSize: 36,
    fontWeight: '900',
    color: '#F43F5E',
    marginBottom: 8,
    },
    finalScoreText: {
    fontSize: 20,
    color: '#FFFFFF',
    marginBottom: 24,
    },
    readyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 24,
    },
    startButton: {
    backgroundColor: '#0284C7', // blue-600
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    elevation: 4,
    },
    startButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    },
    bubble: {
    position: 'absolute',
    backgroundColor: 'rgba(56, 189, 248, 0.28)', // sky-400/30
    borderWidth: 1.5,
    borderColor: '#7DD3FC', // sky-300
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
    },
    bubbleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    },
});