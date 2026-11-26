import { useTheme } from '../../hooks/use-theme';
import { db } from '../../../firebaseConfig';
import { Ionicons } from '@expo/vector-icons';
import {
    addDoc,
    collection,
    getDocs,
    limit,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
} from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

type QuestionType = 'line' | 'bar' | 'pie';

type Question = {
  id: string;
  title: string;
  unit: string;
  type: QuestionType;
  labels: string[];
  values: number[];
  statement: string;
  isTrue: boolean;
  explanation: string;
};

type LeaderboardRecord = {
  id: string;
  name: string;
  score: number;
};

const TIME_LIMIT = 15;
const CHART_WIDTH = Math.max(280, Dimensions.get('window').width - 72);
const PIE_COLORS = ['#f87171', '#60a5fa', '#34d399', '#fbbf24', '#a78bfa'];

const fallbackQuestions: Question[] = [
  {
    id: 'fallback-1',
    title: 'Monthly IELTS study hours',
    unit: 'hours',
    type: 'bar',
    labels: ['Jan', 'Feb', 'Mar', 'Apr'],
    values: [12, 18, 15, 24],
    statement: 'The number of study hours increased from January to April.',
    isTrue: true,
    explanation: 'The value rises from 12 hours in January to 24 hours in April.',
  },
  {
    id: 'fallback-2',
    title: 'Students by skill focus',
    unit: '%',
    type: 'pie',
    labels: ['Reading', 'Writing', 'Listening', 'Speaking'],
    values: [30, 25, 20, 25],
    statement: 'Reading accounts for the largest share of students.',
    isTrue: true,
    explanation: 'Reading has the largest value at 30%.',
  },
];

const toQuestion = (id: string, value: Record<string, unknown>): Question | null => {
  const datasets = value.datasets;
  const values = Array.isArray(value.values)
    ? value.values.filter((item): item is number => typeof item === 'number')
    : Array.isArray(datasets) &&
        typeof datasets[0] === 'object' &&
        datasets[0] !== null &&
        Array.isArray((datasets[0] as { data?: unknown[] }).data)
      ? ((datasets[0] as { data: unknown[] }).data).filter(
          (item): item is number => typeof item === 'number',
        )
      : [];
  const labels = Array.isArray(value.labels)
    ? value.labels.filter((item): item is string => typeof item === 'string')
    : [];
  const type = value.type;

  if (
    typeof value.title !== 'string' ||
    typeof value.unit !== 'string' ||
    !['line', 'bar', 'pie'].includes(type as string) ||
    labels.length === 0 ||
    values.length === 0 ||
    typeof value.statement !== 'string' ||
    typeof value.isTrue !== 'boolean' ||
    typeof value.explanation !== 'string'
  ) {
    return null;
  }

  return {
    id,
    title: value.title,
    unit: value.unit,
    type: type as QuestionType,
    labels,
    values,
    statement: value.statement,
    isTrue: value.isTrue,
    explanation: value.explanation,
  };
};

export default function DataPickerGame() {
  const theme = useTheme();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<boolean | null>(null);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [loading, setLoading] = useState(true);
  const [isFinished, setIsFinished] = useState(false);
  const [username, setUsername] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);

  useEffect(() => {
    const loadQuestions = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'PickerGame'));
        const loaded = snapshot.docs
          .map((item) => toQuestion(item.id, item.data()))
          .filter((item): item is Question => item !== null);
        setQuestions(loaded.length > 0 ? loaded : fallbackQuestions);
      } catch (error) {
        console.error('Error loading PickerGame questions:', error);
        setQuestions(fallbackQuestions);
      } finally {
        setLoading(false);
      }
    };

    void loadQuestions();
  }, []);

  useEffect(() => {
    if (!isFinished) return;
    const leaderboardQuery = query(
      collection(db, 'leaderboard'),
      orderBy('score', 'desc'),
      limit(5),
    );
    return onSnapshot(
      leaderboardQuery,
      (snapshot) => {
        setLeaderboard(
          snapshot.docs.map((item) => {
            const data = item.data();
            return {
              id: item.id,
              name: typeof data.name === 'string' ? data.name : 'Anonymous',
              score: typeof data.score === 'number' ? data.score : 0,
            };
          }),
        );
      },
      (error) => console.error('Error loading leaderboard:', error),
    );
  }, [isFinished]);

  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (loading || isFinished || selectedAnswer !== null || !currentQuestion) return;
    const timer = setTimeout(() => {
      if (timeLeft <= 1) {
        setSelectedAnswer(false);
        if (!currentQuestion.isTrue) setScore((value) => value + 10);
      } else {
        setTimeLeft((value) => value - 1);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [currentQuestion, isFinished, loading, selectedAnswer, timeLeft]);

  const maxValue = useMemo(
    () => Math.max(...(currentQuestion?.values ?? [1]), 1),
    [currentQuestion],
  );

  const handleChoice = (answer: boolean) => {
    if (selectedAnswer !== null || !currentQuestion) return;
    setSelectedAnswer(answer);
    if (answer === currentQuestion.isTrue) setScore((value) => value + 10);
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((value) => value + 1);
      setSelectedAnswer(null);
      setTimeLeft(TIME_LIMIT);
    } else {
      setIsFinished(true);
    }
  };

  const resetGame = () => {
    setCurrentIndex(0);
    setScore(0);
    setSelectedAnswer(null);
    setTimeLeft(TIME_LIMIT);
    setIsFinished(false);
    setIsSaved(false);
    setUsername('');
  };

  const saveScore = async () => {
    if (!username.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập tên của bạn!');
      return;
    }
    try {
      await addDoc(collection(db, 'leaderboard'), {
        name: username.trim(),
        score,
        createdAt: serverTimestamp(),
      });
      setIsSaved(true);
    } catch (error) {
      console.error('Error saving score:', error);
      Alert.alert('Lỗi', 'Không thể lưu điểm lúc này.');
    }
  };

  if (loading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading data from Firebase...</Text>
      </View>
    );
  }

  if (!currentQuestion) {
    return (
      <View style={styles.centerBox}>
        <Text style={styles.errorText}>Không tìm thấy câu hỏi.</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons name="trophy-outline" color="#fbbf24" size={20} />
              <Text style={styles.headerTitle}>DATA PICKER • TASK 1</Text>
            </View>
            <Text style={styles.headerStats}>
              Q: {currentIndex + 1}/{questions.length} | Score: {score}
            </Text>
          </View>

          {isFinished ? (
            <View style={styles.finishBox}>
              <Ionicons name="trophy" color="#f59e0b" size={48} />
              <Text style={[styles.totalScore, { color: theme.text }]}>Total Score: {score} PTS</Text>
              {!isSaved ? (
                <View style={styles.saveRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter your name..."
                    value={username}
                    onChangeText={setUsername}
                  />
                  <TouchableOpacity style={styles.saveBtn} onPress={saveScore}>
                    <Text style={styles.btnTextWhite}>Save</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={styles.savedText}>Đã lưu điểm lên bảng xếp hạng!</Text>
              )}
              {leaderboard.length > 0 && (
                <View style={[styles.leaderboardBox, { backgroundColor: theme.input }]}>
                  <Text style={styles.leaderboardTitle}>Top 5 Leaderboard</Text>
                  {leaderboard.map((item, index) => (
                    <View key={item.id} style={styles.leaderRow}>
                      <Text style={[styles.leaderName, { color: theme.textSecondary }]}>
                        #{index + 1} {item.name}
                      </Text>
                      <Text style={[styles.leaderScore, { color: theme.text }]}>{item.score} pts</Text>
                    </View>
                  ))}
                </View>
              )}
              <TouchableOpacity style={styles.primaryBtn} onPress={resetGame}>
                <Text style={styles.btnTextWhite}>Play Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.gameBody}>
              <View style={styles.timerRow}>
                <Ionicons name="timer-outline" color={theme.text} size={18} />
                <View style={styles.progressBg}>
                  <View style={[styles.progressFill, { width: `${(timeLeft / TIME_LIMIT) * 100}%` }]} />
                </View>
                <Text style={[styles.timerText, { color: theme.text }]}>{timeLeft}s</Text>
              </View>

              <View style={[
                styles.chartBox,
                { backgroundColor: theme.input, borderColor: theme.border },
              ]}>
                <View style={styles.chartHeader}>
                  <Text style={[styles.chartTitle, { color: theme.textSecondary }]}>{currentQuestion.title}</Text>
                  <Text style={styles.unitText}>Unit: {currentQuestion.unit}</Text>
                </View>
                <View style={[styles.chart, { width: CHART_WIDTH }]}>
                  {currentQuestion.type === 'pie' ? (
                    <View style={styles.legend}>
                      {currentQuestion.labels.map((label, index) => (
                        <View key={label} style={styles.legendRow}>
                          <View style={[styles.legendColor, { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }]} />
                          <Text style={{ color: theme.text }}>
                            {label}: {currentQuestion.values[index] ?? 0}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    currentQuestion.values.map((value, index) => (
                      <View key={`${currentQuestion.labels[index]}-${value}`} style={styles.barColumn}>
                        <View style={styles.barTrack}>
                          <View style={[styles.bar, { height: `${(value / maxValue) * 100}%` }]} />
                        </View>
                        <Text style={[styles.axisLabel, { color: theme.textSecondary }]}>
                          {currentQuestion.labels[index]}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </View>

              <View style={[styles.statementBox, { backgroundColor: theme.backgroundSelected }]}>
                <Text style={[styles.statementLabel, { color: theme.primary }]}>Statement:</Text>
                <Text style={[styles.statementText, { color: theme.text }]}>
                  &quot;{currentQuestion.statement}&quot;
                </Text>
              </View>

              <View style={styles.choiceRow}>
                <TouchableOpacity
                  disabled={selectedAnswer !== null}
                  onPress={() => handleChoice(true)}
                  style={[styles.choiceBtn, styles.trueBtn]}
                >
                  <Text style={styles.trueBtnText}>TRUE</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={selectedAnswer !== null}
                  onPress={() => handleChoice(false)}
                  style={[styles.choiceBtn, styles.falseBtn]}
                >
                  <Text style={styles.falseBtnText}>FALSE</Text>
                </TouchableOpacity>
              </View>

              {selectedAnswer !== null && (
                <View style={[
                  styles.explanationBox,
                  { backgroundColor: theme.input, borderColor: theme.border },
                ]}>
                  <Text style={[styles.resultStatus, { color: theme.text }]}>
                    {selectedAnswer === currentQuestion.isTrue ? 'Correct!' : 'Incorrect'}
                  </Text>
                  <Text style={[styles.explanationText, { color: theme.textSecondary }]}>
                    {currentQuestion.explanation}
                  </Text>
                  <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
                    <Text style={styles.btnTextWhite}>
                      {currentIndex + 1 < questions.length ? 'Next Question' : 'Finish'}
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
  safeArea: { flex: 1, backgroundColor: '#f1f5f9' },
  container: { padding: 14, flexGrow: 1, justifyContent: 'center' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingText: { marginTop: 12, fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  errorText: { fontSize: 16, color: '#dc2626', fontWeight: 'bold' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14 },
  header: { backgroundColor: '#0f172a', padding: 12, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  headerStats: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  gameBody: { marginTop: 14, gap: 14 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBg: { flex: 1, height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#3b82f6' },
  timerText: { fontWeight: 'bold', fontSize: 13, color: '#0f172a', width: 28 },
  chartBox: { borderWidth: 1, borderColor: '#3b82f6', backgroundColor: '#f8fafc', borderRadius: 8, padding: 10 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  chartTitle: { fontSize: 12, color: '#64748b', fontWeight: '600', flex: 1 },
  unitText: { fontSize: 11, fontWeight: 'bold', color: '#92400e', backgroundColor: '#fef3c7', padding: 4 },
  chart: { height: 180, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' },
  barColumn: { height: '100%', alignItems: 'center', justifyContent: 'flex-end', flex: 1 },
  barTrack: { height: '85%', width: 28, justifyContent: 'flex-end', backgroundColor: '#dbeafe' },
  bar: { width: '100%', backgroundColor: '#3b82f6' },
  axisLabel: { fontSize: 11, color: '#475569', marginTop: 6 },
  legend: { alignSelf: 'center', gap: 10 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendColor: { width: 12, height: 12, borderRadius: 6 },
  statementBox: { backgroundColor: '#eff6ff', borderLeftWidth: 4, borderLeftColor: '#3b82f6', padding: 12 },
  statementLabel: { fontSize: 12, fontWeight: 'bold', color: '#1e3a8a' },
  statementText: { marginTop: 4, fontStyle: 'italic', fontWeight: '600', color: '#0f172a' },
  choiceRow: { flexDirection: 'row', gap: 10 },
  choiceBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  trueBtn: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
  falseBtn: { backgroundColor: '#fff5f5', borderColor: '#fecdd3' },
  trueBtnText: { color: '#047857', fontWeight: 'bold' },
  falseBtnText: { color: '#be123c', fontWeight: 'bold' },
  explanationBox: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#f8fafc', gap: 8 },
  resultStatus: { fontWeight: 'bold', fontSize: 14, color: '#0f172a' },
  explanationText: { fontSize: 13, color: '#334155', lineHeight: 18 },
  nextBtn: { backgroundColor: '#1e293b', paddingVertical: 12, borderRadius: 6, alignItems: 'center' },
  finishBox: { paddingVertical: 20, alignItems: 'center', gap: 14 },
  totalScore: { fontSize: 22, fontWeight: 'bold', color: '#0f172a' },
  saveRow: { flexDirection: 'row', gap: 8, width: '100%' },
  input: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 42 },
  saveBtn: { backgroundColor: '#2563eb', paddingHorizontal: 16, justifyContent: 'center', borderRadius: 8 },
  savedText: { color: '#059669', fontWeight: 'bold' },
  leaderboardBox: { width: '100%', backgroundColor: '#f8fafc', padding: 12, borderRadius: 8, gap: 6 },
  leaderboardTitle: { fontWeight: 'bold', fontSize: 14, marginBottom: 4 },
  leaderRow: { flexDirection: 'row', justifyContent: 'space-between' },
  leaderName: { color: '#334155', fontSize: 13 },
  leaderScore: { fontWeight: 'bold', color: '#0f172a', fontSize: 13 },
  primaryBtn: { backgroundColor: '#0f172a', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 },
  btnTextWhite: { color: '#fff', fontWeight: 'bold' },
});
