import { useTheme } from '../../hooks/use-theme';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../../firebaseConfig';
import { collection, getDocs } from 'firebase/firestore';

// Định nghĩa cấu trúc dữ liệu Collocation
interface CollocationData {
  adjectiveOrVerb: string;
  type: 'Adj' | 'Verb';
  meaning: string;
}

interface NounColumn {
  id: string;
  noun: string;
  matches: CollocationData[];
}

type FallingBlock = CollocationData & {
  currentColumn: number;
  yPos: number;
};

// Chọn ngẫu nhiên một khối từ dữ liệu
const getRandomBlock = (nounColumns: NounColumn[]): FallingBlock => {
  if (nounColumns.length === 0) {
    throw new Error('Collocation Tetris has no noun columns.');
  }

  const randomColumn = nounColumns[Math.floor(Math.random() * nounColumns.length)];
  const randomMatch =
    randomColumn.matches[Math.floor(Math.random() * randomColumn.matches.length)];

  return {
    ...randomMatch,
    currentColumn: Math.floor(Math.random() * nounColumns.length),
    yPos: 0,
  };
};

export default function CollocationTetris() {
  const theme = useTheme();
  const [nounColumns, setNounColumns] = useState<NounColumn[]>([]);
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [currentBlock, setCurrentBlock] = useState<FallingBlock | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; isCorrect: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Lưu lịch sử các từ đã xếp đúng ở đáy mỗi cột
  const [stackedBlocks, setStackedBlocks] = useState<Record<string, CollocationData[]>>({});

  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentBlockRef = useRef<FallingBlock | null>(null);
  const MAX_Y = 68; // Giới hạn chiều cao rơi (% khung game)
  const STEP_Y = 5; // Tốc độ rơi mỗi nhịp

  // Lấy dữ liệu trực tiếp từ Firebase (không seed)
  useEffect(() => {
    const fetchColumns = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'CollocationTetrisGame'));
        const uniqueColumns = new Map<string, NounColumn>();

        snapshot.docs.forEach((doc) => {
          const data = doc.data();
          const noun = String(data.noun || '').toUpperCase();
          let columnId = String(data.id || '').toLowerCase();

          if (!columnId) {
            if (noun.includes('ISSUE') || noun.includes('PROBLEM')) columnId = 'issue';
            else if (noun.includes('CHANGE') || noun.includes('EFFECT')) columnId = 'change';
            else if (noun.includes('EVIDENCE') || noun.includes('DATA')) columnId = 'evidence';
          }

          if (['issue', 'change', 'evidence'].includes(columnId)) {
            uniqueColumns.set(columnId, { ...data, id: columnId } as NounColumn);
          }
        });

        const columnOrder = ['issue', 'change', 'evidence'];
        const data = Array.from(uniqueColumns.values()).sort((first, second) => {
          const firstIndex = columnOrder.indexOf(first.id);
          const secondIndex = columnOrder.indexOf(second.id);
          return (firstIndex === -1 ? 999 : firstIndex) - (secondIndex === -1 ? 999 : secondIndex);
        });

        setNounColumns(data);
        setStackedBlocks(Object.fromEntries(data.map((column) => [column.id, []])));
      } catch (error) {
        console.error('Error loading Collocation Tetris data from Firebase:', error);
        setLoadError('Unable to load Collocation Tetris data from Firebase.');
      } finally {
        setLoading(false);
      }
    };

    fetchColumns();
  }, []);

  useEffect(() => {
    currentBlockRef.current = currentBlock;
  }, [currentBlock]);

  // Xử lý khi khối chạm đáy
  const handleBlockLand = useCallback(
    (block: FallingBlock) => {
      const targetColumn = nounColumns[block.currentColumn];
      if (!targetColumn) return;

      const isCorrectMatch = targetColumn.matches.some(
        (m) => m.adjectiveOrVerb === block.adjectiveOrVerb
      );

      if (isCorrectMatch) {
        const nextScore = score + 10;
        const currentStack = stackedBlocks[targetColumn.id] || [];
        const updatedStack = [...currentStack, block];

        setScore(nextScore);
        setHighScore((prev) => Math.max(prev, nextScore));
        setStackedBlocks((prev) => ({
          ...prev,
          [targetColumn.id]: updatedStack,
        }));
        setFeedback({
          message: `Correct! +10: ${block.adjectiveOrVerb} ${targetColumn.noun
            .split(' ')[0]
            .toLowerCase()}`,
          isCorrect: true,
        });

        // Kiểm tra Game Over nếu cột đầy (3 khối)
        if (updatedStack.length >= 3) {
          setIsGameOver(true);
          setIsPlaying(false);
          setCurrentBlock(null);
          return;
        }
      } else {
        setScore((prev) => Math.max(0, prev - 5));
        setFeedback({
          message: `Incorrect! "${block.adjectiveOrVerb}" does not go with ${targetColumn.noun}`,
          isCorrect: false,
        });
      }

      setTimeout(() => setFeedback(null), 1500);
      setCurrentBlock(getRandomBlock(nounColumns));
    },
    [nounColumns, score, stackedBlocks]
  );

  // Vòng lặp rơi của khối
  useEffect(() => {
    if (isPlaying && !isGameOver) {
      gameLoopRef.current = setInterval(() => {
        const block = currentBlockRef.current;
        if (!block) return;

        if (block.yPos >= MAX_Y) {
          clearInterval(gameLoopRef.current!);
          currentBlockRef.current = null;
          setCurrentBlock(null);
          handleBlockLand(block);
          return;
        }

        const nextBlock = { ...block, yPos: block.yPos + STEP_Y };
        currentBlockRef.current = nextBlock;
        setCurrentBlock(nextBlock);
      }, 300 - Math.min(score * 2, 150));
    }

    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [isPlaying, isGameOver, handleBlockLand, score]);

  // Các hàm điều khiển cảm ứng
  const moveLeft = () => {
    if (!isPlaying || !currentBlock) return;
    setCurrentBlock((prev) =>
      prev ? { ...prev, currentColumn: Math.max(0, prev.currentColumn - 1) } : null
    );
  };

  const moveRight = () => {
    if (!isPlaying || !currentBlock) return;
    setCurrentBlock((prev) =>
      prev
        ? { ...prev, currentColumn: Math.min(nounColumns.length - 1, prev.currentColumn + 1) }
        : null
    );
  };

  const dropFaster = () => {
    if (!isPlaying || !currentBlock) return;
    setCurrentBlock((prev) =>
      prev ? { ...prev, yPos: Math.min(MAX_Y, prev.yPos + 12) } : null
    );
  };

  const selectColumnDirectly = (colIndex: number) => {
    if (!isPlaying || !currentBlock) return;
    setCurrentBlock((prev) => (prev ? { ...prev, currentColumn: colIndex } : null));
  };

  // Bắt đầu / Chơi lại
  const startGame = () => {
    setScore(0);
    setStackedBlocks(Object.fromEntries(nounColumns.map((column) => [column.id, []])));
    setIsGameOver(false);
    setIsPlaying(true);
    setCurrentBlock(getRandomBlock(nounColumns));
    setFeedback(null);
  };

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color="#60a5fa" />
        <Text style={styles.loadingText}>Currently loading data from Firebase...</Text>
      </View>
    );
  }

  if (loadError || nounColumns.length === 0) {
    return (
      <View style={styles.centerScreen}>
        <Text style={styles.errorText}>
          {loadError || 'No Collocation Tetris data found in Firebase.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <Text style={styles.title}>COLLOCATION TETRIS</Text>
        <View style={styles.scoreRow}>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreLabel}>SCORE</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreLabel}>🏆 BEST</Text>
            <Text style={[styles.scoreValue, styles.highScoreValue]}>{highScore}</Text>
          </View>
        </View>
      </View>

      <View style={styles.feedbackContainer}>
        {feedback && (
          <View
            style={[
              styles.feedbackBanner,
              feedback.isCorrect ? styles.feedbackSuccess : styles.feedbackError,
            ]}
          >
            <Text style={styles.feedbackText}>{feedback.message}</Text>
          </View>
        )}
      </View>

      <View style={styles.boardContainer}>
        <View style={styles.columnsWrapper}>
          {nounColumns.map((col, colIndex) => {
            const isActiveColumn = isPlaying && currentBlock?.currentColumn === colIndex;
            const colStack = stackedBlocks[col.id] || [];

            return (
              <TouchableOpacity
                key={col.id}
                activeOpacity={0.9}
                onPress={() => selectColumnDirectly(colIndex)}
                style={[styles.column, isActiveColumn && styles.activeColumn]}
              >
                {/* Khối đang rơi trong cột này */}
                {isActiveColumn && currentBlock && (
                  <View style={[styles.fallingBlock, { top: `${currentBlock.yPos}%` }]}>
                    <Text style={styles.blockType}>{currentBlock.type}</Text>
                    <Text style={styles.blockWord} numberOfLines={1}>
                      {currentBlock.adjectiveOrVerb}
                    </Text>
                    <Text style={styles.blockMeaning} numberOfLines={2}>
                      {currentBlock.meaning}
                    </Text>
                  </View>
                )}

                <View style={styles.stackedArea}>
                  {colStack.map((item, idx) => (
                    <View
                      key={`${item.adjectiveOrVerb}-${idx}`}
                      style={styles.stackedBlock}
                    >
                      <Text style={styles.stackedText}>{item.adjectiveOrVerb}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.columnFooter}>
                  <Text style={styles.nounTitle}>{col.noun}</Text>
                  <Text style={styles.stackCount}>{colStack.length}/3</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {(!isPlaying || isGameOver) && (
          <View style={styles.overlay}>
            <Text style={styles.overlayTitle}>
              {isGameOver ? 'Game Over' : 'Ready to Play'}
            </Text>
            <Text style={styles.overlaySubtitle}>
              Move each word to the noun it collocates with. Fill a column to end the game.
            </Text>
            <TouchableOpacity style={styles.startBtn} onPress={startGame} activeOpacity={0.8}>
              <Text style={styles.startBtnText}>
                {isGameOver ? 'Play Again' : 'Start Game'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={[styles.controlBtn, !isPlaying && styles.controlBtnDisabled]}
          onPress={moveLeft}
          disabled={!isPlaying}
          activeOpacity={0.7}
        >
          <Text style={styles.controlBtnText}>LEFT</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.controlBtn, styles.dropBtn, !isPlaying && styles.controlBtnDisabled]}
          onPress={dropFaster}
          disabled={!isPlaying}
          activeOpacity={0.7}
        >
          <Text style={styles.controlBtnText}>DROP</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.controlBtn, !isPlaying && styles.controlBtnDisabled]}
          onPress={moveRight}
          disabled={!isPlaying}
          activeOpacity={0.7}
        >
          <Text style={styles.controlBtnText}>RIGHT</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
                container: {
                flex: 1,
                backgroundColor: '#0f172a', // slate-900
                paddingHorizontal: 14,
                paddingVertical: 10,
                justifyContent: 'space-between',
                },
                centerScreen: {
                flex: 1,
                backgroundColor: '#0f172a',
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
                // Header
                header: {
                alignItems: 'center',
                gap: 10,
                marginTop: 4,
                },
                title: {
                fontSize: 22,
                fontWeight: '900',
                color: '#818cf8', // indigo-400
                letterSpacing: 1.5,
                },
                scoreRow: {
                flexDirection: 'row',
                gap: 14,
                },
                scoreBadge: {
                backgroundColor: '#1e293b',
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: '#334155',
                alignItems: 'center',
                minWidth: 100,
                },
                scoreLabel: {
                fontSize: 10,
                fontWeight: '700',
                color: '#94a3b8',
                },
                scoreValue: {
                fontSize: 18,
                fontWeight: '800',
                color: '#38bdf8', // sky-400
                },
                highScoreValue: {
                color: '#fbbf24', // amber-400
                },
                // Feedback
                feedbackContainer: {
                height: 36,
                justifyContent: 'center',
                alignItems: 'center',
                },
                feedbackBanner: {
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 20,
                },
                feedbackSuccess: {
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                borderWidth: 1,
                borderColor: '#10b981',
                },
                feedbackError: {
                backgroundColor: 'rgba(239, 68, 68, 0.2)',
                borderWidth: 1,
                borderColor: '#ef4444',
                },
                feedbackText: {
                color: '#ffffff',
                fontSize: 12,
                fontWeight: '700',
                },
                // Game Board
                boardContainer: {
                flex: 1,
                backgroundColor: '#1e293b',
                borderRadius: 16,
                borderWidth: 1,
                borderColor: '#334155',
                overflow: 'hidden',
                marginVertical: 8,
                },
                columnsWrapper: {
                flex: 1,
                flexDirection: 'row',
                },
                column: {
                flex: 1,
                borderRightWidth: 1,
                borderRightColor: '#334155',
                justifyContent: 'flex-end',
                position: 'relative',
                },
                activeColumn: {
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                },
                fallingBlock: {
                position: 'absolute',
                left: 4,
                right: 4,
                backgroundColor: '#4f46e5', // indigo-600
                borderRadius: 10,
                paddingVertical: 8,
                paddingHorizontal: 6,
                alignItems: 'center',
                borderWidth: 1.5,
                borderColor: '#a5b4fc',
                zIndex: 10,
                elevation: 5,
                },
                blockType: {
                fontSize: 9,
                fontWeight: '800',
                color: '#c7d2fe',
                backgroundColor: 'rgba(15, 23, 42, 0.4)',
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: 4,
                marginBottom: 2,
                },
                blockWord: {
                fontSize: 13,
                fontWeight: '800',
                color: '#ffffff',
                textAlign: 'center',
                },
                blockMeaning: {
                fontSize: 10,
                color: '#e0e7ff',
                marginTop: 2,
                },
                stackedArea: {
                paddingHorizontal: 4,
                paddingBottom: 6,
                gap: 4,
                },
                stackedBlock: {
                backgroundColor: '#059669', // emerald-600
                paddingVertical: 6,
                paddingHorizontal: 4,
                borderRadius: 6,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#34d399',
                },
                stackedText: {
                color: '#ffffff',
                fontSize: 11,
                fontWeight: '700',
                },
                columnFooter: {
                backgroundColor: '#0f172a',
                paddingVertical: 10,
                paddingHorizontal: 4,
                alignItems: 'center',
                borderTopWidth: 2,
                borderTopColor: '#475569',
                },
                nounTitle: {
                color: '#f8fafc',
                fontSize: 12,
                fontWeight: '800',
                textAlign: 'center',
                },
                stackCount: {
                color: '#94a3b8',
                fontSize: 10,
                marginTop: 2,
                },
                // Overlay
                overlay: {
                ...StyleSheet.absoluteFill,
                backgroundColor: 'rgba(15, 23, 42, 0.88)',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
                zIndex: 20,
                },
                overlayTitle: {
                fontSize: 26,
                fontWeight: '900',
                color: '#ffffff',
                marginBottom: 8,
                },
                overlaySubtitle: {
                fontSize: 14,
                color: '#cbd5e1',
                textAlign: 'center',
                marginBottom: 20,
                lineHeight: 20,
                },
                startBtn: {
                backgroundColor: '#4f46e5',
                paddingHorizontal: 28,
                paddingVertical: 14,
                borderRadius: 12,
                },
                startBtnText: {
                color: '#ffffff',
                fontSize: 16,
                fontWeight: '800',
                },
                // Controls
                controlsRow: {
                flexDirection: 'row',
                gap: 10,
                marginBottom: 4,
                },
                controlBtn: {
                flex: 1,
                backgroundColor: '#1e293b',
                paddingVertical: 15,
                borderRadius: 12,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#334155',
                },
                dropBtn: {
                backgroundColor: '#312e81',
                borderColor: '#4f46e5',
                },
                controlBtnDisabled: {
                opacity: 0.4,
                },
                controlBtnText: {
                color: '#ffffff',
                fontSize: 15,
                fontWeight: '700',
                },
});