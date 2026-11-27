import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Play } from 'lucide-react-native';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Lưu ý: Kiểm tra lại đường dẫn tương đối tới file gamedetail của bạn
import SubscriptionGate from '../../../components/SubscriptionGate';
import { game_DATA } from '../../../data/gamedetail';
import { useTheme } from '../../../hooks/use-theme';

const TAG_STYLES: Record<string, { bg: string; text: string }> = {
  blue: { bg: '#dbeafe', text: '#1d4ed8' },
  green: { bg: '#dcfce7', text: '#15803d' },
  amber: { bg: '#fef3c7', text: '#b45309' },
  red: { bg: '#fee2e2', text: '#b91c1c' },
  purple: { bg: '#f3e8ff', text: '#7e22ce' },
  default: { bg: '#e2e8f0', text: '#334155' },
};

export default function GameDetailRoute() {
  return (
    <SubscriptionGate>
      <GameDetail />
    </SubscriptionGate>
  );
}

function GameDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();

  const game = game_DATA.find((g) => g.id === Number(id));
  const [howToPlay, objective] = game?.desc.split(/•\s*Goal:\s*/i) || [];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/explore');
    }
  };

  if (!game) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>⚠️</Text>
          <Text style={styles.emptyTitle}>Game not found!</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={handleBack}>
            <Text style={styles.emptyBtnText}>Back to Game Center</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const tagStyle = (game.tagColor && TAG_STYLES[game.tagColor]) || TAG_STYLES.default;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Nút quay lại */}
        <TouchableOpacity style={styles.backLink} onPress={handleBack}>
          <ArrowLeft color={theme.textSecondary} size={18} />
          <Text style={[styles.backLinkText, { color: theme.textSecondary }]}>Back to Game Center</Text>
        </TouchableOpacity>

        {/* Thẻ nội dung chính */}
        <View style={[
          styles.card,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
          {/* Phần Visual / Icon */}
          <View style={styles.visualBox}>
            <Text style={styles.gameEmoji}>{game.icon}</Text>
            <View style={styles.gameNumberBadge}>
              <Text style={styles.gameNumberText}>
                GAME #{String(game.id).padStart(2, '0')}
              </Text>
            </View>
          </View>

          {/* Danh mục & Tag */}
          <View style={styles.headingRow}>
            <Text style={styles.categoryText}>IELTS {game.category}</Text>
            {game.tag && (
              <View style={[styles.tagBadge, { backgroundColor: tagStyle.bg }]}>
                <Text style={[styles.tagText, { color: tagStyle.text }]}>
                  {game.tag}
                </Text>
              </View>
            )}
          </View>

          {/* Tiêu đề Game */}
          <Text style={[styles.title, { color: theme.text }]}>{game.title}</Text>

          {/* Khối hướng dẫn chơi */}
          <View style={styles.instructionsWrapper}>
            <View style={[
              styles.instructionBlock,
              { backgroundColor: theme.input, borderColor: theme.border },
            ]}>
              <Text style={styles.instructionIcon}>🎯</Text>
              <View style={styles.instructionTextCol}>
                <Text style={[styles.instructionTitle, { color: theme.text }]}>How to Play</Text>
                <Text style={[styles.instructionBody, { color: theme.textSecondary }]}>
                  {howToPlay?.replace(/^•\s*How to play:\s*/i, '').trim() ||
                    'Complete the challenge to earn points and improve your IELTS skills.'}
                </Text>
              </View>
            </View>

            {objective && (
              <View style={[
                styles.instructionBlock,
                { backgroundColor: theme.input, borderColor: theme.border },
              ]}>
                <Text style={styles.instructionIcon}>💡</Text>
                <View style={styles.instructionTextCol}>
                  <Text style={[styles.instructionTitle, { color: theme.text }]}>Objective</Text>
                  <Text style={[styles.instructionBody, { color: theme.textSecondary }]}>{objective.trim()}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Meta Info */}
          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>⏱ 5-10 mins</Text>
            </View>
            <View style={styles.metaChip}>
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>✦ Learn IELTS</Text>
            </View>
            <View style={styles.metaChip}>
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>↗ Has scoring</Text>
            </View>
          </View>

          {/* Nút hành động */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.startButton}
              onPress={() => 
                // router.push(`/games/${game.id}` as any)}
                router.push({
                  pathname: '/games/[id]',
                  params: { id: String(game.id) },
                })
              }
            >
              <Play color="#ffffff" size={18} fill="#ffffff" />
              <Text style={styles.startButtonText}>Start Game</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.secondaryButton}
              onPress={handleBack}
            >
              <Text style={styles.secondaryButtonText}>Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  visualBox: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  gameEmoji: {
    fontSize: 54,
  },
  gameNumberBadge: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  gameNumberText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563eb',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tagBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
  },
  instructionsWrapper: {
    gap: 12,
    marginBottom: 18,
  },
  instructionBlock: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  instructionIcon: {
    fontSize: 22,
    marginTop: 2,
  },
  instructionTextCol: {
    flex: 1,
  },
  instructionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  instructionBody: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  metaChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  startButton: {
    flex: 2,
    flexDirection: 'row',
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  secondaryButtonText: {
    color: '#334155',
    fontSize: 15,
    fontWeight: '700',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyIcon: {
    fontSize: 42,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#dc2626',
    marginBottom: 16,
  },
  emptyBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  emptyBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
});
