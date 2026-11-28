import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Mic,
  Book,
  Headphones,
  Sparkles,
  Puzzle,
  Zap,
  Link2,
  GitBranch,
  Car,
  Shuffle,
  Trophy,
  Flame,
  ChevronRight,
} from 'lucide-react-native';
import { SafeAreaView} from 'react-native-safe-area-context';
import { auth, db } from '../../../firebaseConfig';
import { collection, doc, getCountFromServer, getDoc } from 'firebase/firestore';
import { useTheme } from '../../hooks/use-theme';

type GameRouteId = 2 | 4 | 5 | 6 | 7 | 8 | 9;

interface GameMenuItem {
  id: GameRouteId;
  title: string;
  subtitle: string;
  skillTag: string;
  collectionName: string;
  color: string;
  bgColor: string;
  icon: React.ReactNode;
}

const MINI_GAMES: GameMenuItem[] = [
  {
    id: 2,
    title: 'Sentence Scramble',
    subtitle: 'Match the words to form a correct sentence',
    skillTag: 'Grammar',
    collectionName: 'SentenceScrambleGame',
    color: '#2563EB',
    bgColor: '#DBEAFE',
    icon: <Shuffle size={24} color="#2563EB" />,
  },
  {
    id: 4,
    title: 'Academic Vocab Pop',
    subtitle: 'Pop academic vocabulary bubbles',
    skillTag: 'Lexical',
    collectionName: 'VocabGamequestions',
    color: '#0891B2',
    bgColor: '#CFFAFE',
    icon: <Sparkles size={24} color="#0891B2" />,
  },
  {
    id: 5,
    title: 'Linker Chain',
    subtitle: 'Choose the correct linking words to connect sentences',
    skillTag: 'Cohesion',
    collectionName: 'LinkerChainGame',
    color: '#4F46E5',
    bgColor: '#E0E7FF',
    icon: <Link2 size={24} color="#4F46E5" />,
  },
  {
    id: 6,
    title: 'Brainstorm Blink',
    subtitle: 'Quickly select Task 2 ideas under pressure',
    skillTag: 'Task 2 Ideas',
    collectionName: 'BrainstormBlinkGame',
    color: '#D97706',
    bgColor: '#FEF3C7',
    icon: <Zap size={24} color="#D97706" />,
  },
  {
    id: 7,
    title: 'Punctuation Maze',
    subtitle: 'Navigate through the maze by choosing the correct punctuation marks',
    skillTag: 'Punctuation',
    collectionName: 'PunctuationMazeGame',
    color: '#9333EA',
    bgColor: '#F3E8FF',
    icon: <GitBranch size={24} color="#9333EA" />,
  },
  {
    id: 9,
    title: 'Paraphrase Sprint',
    subtitle: 'Race against the clock with Band 8+ synonym choices',
    skillTag: 'Paraphrase',
    collectionName: 'ParaphraseSprintGame',
    color: '#059669',
    bgColor: '#D1FAE5',
    icon: <Car size={24} color="#059669" />,
  },
  {
    id: 8,
    title: 'Paragraph Puzzle',
    subtitle: 'Rearrange sentences to form a coherent paragraph',
    skillTag: 'Structure',
    collectionName: 'ParagraphPuzzleGame',
    color: '#E11D48',
    bgColor: '#FFE4E6',
    icon: <Puzzle size={24} color="#E11D48" />,
  },
];

export default function Dashboard() {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const [questionCounts, setQuestionCounts] = useState<Record<number, number | null>>({});
  const [totalQuestions, setTotalQuestions] = useState<number | null>(null);
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [statsError, setStatsError] = useState(false);
  const [userName, setUserName] = useState(() => {
    const user = auth.currentUser;
    return user?.displayName?.trim() || user?.email?.split('@')[0] || 'Student';
  });

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    let isMounted = true;
    const fallbackName =
      user.displayName?.trim() || user.email?.split('@')[0] || 'Student';

    setUserName(fallbackName);

    const loadProfileName = async () => {
      try {
        const snapshot = await getDoc(doc(db, 'users', user.uid));
        const profileName = snapshot.data()?.name;

        if (isMounted && typeof profileName === 'string' && profileName.trim()) {
          setUserName(profileName.trim());
        }
      } catch (error) {
        console.error('Error loading dashboard user name:', error);
      }
    };

    void loadProfileName();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchFirebaseStats = async () => {
      const results = await Promise.all(
        MINI_GAMES.map(async (game) => {
          try {
            const snapshot = await getCountFromServer(
              collection(db, game.collectionName)
            );
            return { id: game.id, count: snapshot.data().count };
          } catch (error) {
            console.error(
              `Error counting questions in collection ${game.collectionName}:`,
              error
            );
            return { id: game.id, count: null };
          }
        })
      );

      if (!isMounted) return;

      const counts: Record<number, number | null> = {};
      let total = 0;
      let hasError = false;

      results.forEach(({ id, count }) => {
        counts[id] = count;
        if (count === null) {
          hasError = true;
        } else {
          total += count;
        }
      });

      setQuestionCounts(counts);
      setTotalQuestions(hasError ? null : total);
      setStatsError(hasError);
      setStatsLoaded(true);
    };

    void fetchFirebaseStats();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.scrollContainer}
      >
        {/* TOP HEADER & USER STATS */}
        <View style={styles.headerBanner}>
          <View style={styles.headerTopRow}>
            <View>
              <Text style={styles.greetingText}>Hi, {userName}</Text>
              <Text style={styles.headerTitle}>IELTS Engine</Text>
            </View>
            <View style={styles.streakBadge}>
              <Flame size={18} color="#F97316" fill="#F97316" />
              <Text style={styles.streakText}>1 Days</Text>
            </View>
          </View>

          {/* Thống kê nhanh từ Firebase */}
          <View style={styles.statsOverview}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{MINI_GAMES.length}</Text>
              <Text style={styles.statLabel}>Mini-Games</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>
                {totalQuestions ?? (statsError ? '—' : '…')}
              </Text>
              <Text style={styles.statLabel}>Questions</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Trophy size={20} color="#FACC15" />
              <Text style={styles.statLabel}>Band 8.0+ Goal</Text>
            </View>
          </View>
        </View>

        {/* SECTION 1: IELTS AI */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>Practice IELTS with AI</Text>

          {/* Card 1: Chấm điểm AI trực tiếp qua API */}
          <TouchableOpacity
            style={styles.speakingPrimaryCard}
            activeOpacity={0.85}
            onPress={() => router.push('/speaking')}
          >
            <View style={styles.speakingIconBox}>
              <Mic size={28} color="#FFFFFF" />
            </View>
            <View style={styles.speakingTextContent}>
              <View style={styles.aiTag}>
                <Text style={styles.aiTagText}>AI SCORING API</Text>
              </View>
              <Text style={styles.speakingCardTitle}>
                IELTS Speaking
              </Text>
              <Text style={styles.speakingCardDesc}>
                Record your answer, get instant feedback, and receive a Band score with AI suggestions for improvement.
              </Text>
            </View>
            <ChevronRight size={22} color="#94A3B8" />
          </TouchableOpacity>

          {/* Card 2: Ielts writing */}
          <TouchableOpacity
            style={styles.speakingPrimaryCard}
            activeOpacity={0.85}
            onPress={() => router.push('/writing')}
          >
            <View style={styles.speakingIconBox}>
              <Book size={28} color="#FFFFFF" />
            </View>
            <View style={styles.speakingTextContent}>
              <View style={styles.aiTag}>
                <Text style={styles.aiTagText}>AI SCORING API</Text>
              </View>
              <Text style={styles.speakingCardTitle}>
                IELTS Writing
              </Text>
              <Text style={styles.speakingCardDesc}>
                Practice IELTS Writing tasks, receive instant feedback, and get a Band score with AI suggestions for improvement.
              </Text>
            </View>
            <ChevronRight size={22} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* SECTION 2: IELTS Reading, Listening */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>IELTS Reading and Listening</Text>
            <Text style={styles.liveSyncText}>
              {statsError
                ? '● Error fetching stats'
                : statsLoaded
                  ? '● Live Firebase'
                  : '● Loading...'}
            </Text>
          </View>
                <TouchableOpacity
            style={styles.speakingPrimaryCard}
            activeOpacity={0.85}
            onPress={() => router.push('/writing')}
          >
            <View style={styles.speakingIconBox}>
              <Book size={28} color="#FFFFFF" />
            </View>
            <View style={styles.speakingTextContent}>
              <View style={styles.aiTag}>
                <Text style={styles.aiTagText}>AI SCORING API</Text>
              </View>
              <Text style={styles.speakingCardTitle}>
                IELTS Reading
              </Text>
              <Text style={styles.speakingCardDesc}>
                Practice IELTS Reading mini-tests, receive instant feedback, and get a Band score with AI suggestions for improvement.
              </Text>
            </View>
            <ChevronRight size={22} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.speakingPrimaryCard}
            activeOpacity={0.85}
            onPress={() => router.push('/writing')}
          >
            <View style={styles.speakingIconBox}>
              <Headphones size={28} color="#FFFFFF" />
            </View>
            <View style={styles.speakingTextContent}>
              <View style={styles.aiTag}>
                <Text style={styles.aiTagText}>AI SCORING API</Text>
              </View>
              <Text style={styles.speakingCardTitle}>
                IELTS Listening
              </Text>
              <Text style={styles.speakingCardDesc}>
                Practice IELTS Listening mini-tests, receive instant feedback, and get a Band score with AI suggestions for improvement.
              </Text>
            </View>
            <ChevronRight size={22} color="#94A3B8" />
          </TouchableOpacity>
          
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  scrollContainer: {
  paddingBottom: 32,
  },
  headerBanner: {
  backgroundColor: '#0F172A', // slate-900
  paddingHorizontal: 20,
  paddingTop: 18,
  paddingBottom: 24,
  borderBottomLeftRadius: 28,
  borderBottomRightRadius: 28,
  gap: 18,
  },
  headerTopRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  },
  greetingText: {
  fontSize: 13,
  color: '#94A3B8',
  fontWeight: '600',
  },
  headerTitle: {
  fontSize: 24,
  fontWeight: '900',
  color: '#FFFFFF',
  marginTop: 2,
  },
  streakBadge: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  backgroundColor: 'rgba(249, 115, 22, 0.15)',
  borderWidth: 1,
  borderColor: 'rgba(249, 115, 22, 0.4)',
  paddingHorizontal: 12,
  paddingVertical: 6,
  borderRadius: 999,
  },
  streakText: {
  color: '#FDBA74',
  fontWeight: '800',
  fontSize: 13,
  },
  statsOverview: {
  flexDirection: 'row',
  backgroundColor: '#1E293B',
  borderRadius: 16,
  paddingVertical: 14,
  paddingHorizontal: 12,
  borderWidth: 1,
  borderColor: '#334155',
  alignItems: 'center',
  justifyContent: 'space-around',
  },
  statBox: {
  alignItems: 'center',
  gap: 4,
  },
  statNumber: {
  fontSize: 20,
  fontWeight: '900',
  color: '#38BDF8',
  },
  statLabel: {
  fontSize: 11,
  color: '#CBD5E1',
  fontWeight: '600',
  },
  statDivider: {
  width: 1,
  height: 28,
  backgroundColor: '#334155',
  },
  sectionContainer: {
  paddingHorizontal: 16,
  marginTop: 22,
  gap: 12,
  },
  sectionHeaderRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  },
  sectionHeading: {
  fontSize: 18,
  fontWeight: '800',
  color: '#0F172A',
  },
  liveSyncText: {
  fontSize: 12,
  fontWeight: '700',
  color: '#10B981',
  },
  speakingPrimaryCard: {
  backgroundColor: '#1E293B',
  borderRadius: 18,
  padding: 16,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 14,
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 8,
  elevation: 3,
  },
  speakingIconBox: {
  width: 52,
  height: 52,
  borderRadius: 14,
  backgroundColor: '#2563EB',
  justifyContent: 'center',
  alignItems: 'center',
  },
  speakingTextContent: {
  flex: 1,
  gap: 4,
  },
  aiTag: {
  alignSelf: 'flex-start',
  backgroundColor: 'rgba(56, 189, 248, 0.18)',
  paddingHorizontal: 8,
  paddingVertical: 2,
  borderRadius: 6,
  },
  aiTagText: {
  color: '#38BDF8',
  fontSize: 10,
  fontWeight: '800',
  },
  speakingCardTitle: {
  fontSize: 16,
  fontWeight: '800',
  color: '#FFFFFF',
  },
  speakingCardDesc: {
  fontSize: 12,
  color: '#CBD5E1',
  lineHeight: 17,
  },
  speakingSecondaryCard: {
  backgroundColor: '#FFFFFF',
  borderRadius: 16,
  padding: 14,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  borderWidth: 1,
  borderColor: '#E2E8F0',
  },
  speakingSecondaryIcon: {
  width: 44,
  height: 44,
  borderRadius: 12,
  backgroundColor: '#FEE2E2',
  justifyContent: 'center',
  alignItems: 'center',
  },
  speakingSecondaryTitle: {
  fontSize: 15,
  fontWeight: '800',
  color: '#0F172A',
  },
  speakingSecondaryDesc: {
  fontSize: 12,
  color: '#64748B',
  lineHeight: 17,
  },
  gamesGrid: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: 12,
  },
  gameCard: {
  width: '48%',
  backgroundColor: '#FFFFFF',
  borderRadius: 16,
  padding: 14,
  borderWidth: 1,
  borderColor: '#E2E8F0',
  justifyContent: 'space-between',
  shadowColor: '#000',
  shadowOpacity: 0.03,
  shadowRadius: 5,
  elevation: 1,
  },
  gameCardTop: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: 10,
  },
  gameIconWrapper: {
  width: 42,
  height: 42,
  borderRadius: 12,
  justifyContent: 'center',
  alignItems: 'center',
  },
  skillPill: {
  backgroundColor: '#F8FAFC',
  paddingHorizontal: 8,
  paddingVertical: 3,
  borderRadius: 6,
  borderWidth: 1,
  borderColor: '#E2E8F0',
  },
  skillPillText: {
  fontSize: 10,
  fontWeight: '800',
  },
  gameTitle: {
  fontSize: 15,
  fontWeight: '800',
  color: '#0F172A',
  marginBottom: 4,
  },
  gameSubtitle: {
  fontSize: 12,
  color: '#64748B',
  lineHeight: 16,
  marginBottom: 12,
  },
  gameCardFooter: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  borderTopWidth: 1,
  borderTopColor: '#F1F5F9',
  paddingTop: 8,
  },
  questionCountText: {
  fontSize: 11,
  color: '#94A3B8',
  fontWeight: '600',
  },
  playNowText: {
  fontSize: 12,
  fontWeight: '800',
  },
});