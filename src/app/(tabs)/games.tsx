import { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// import { useNavigation } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';

import { CATEGORIES, game_DATA } from '../../data/gamedetail';
import { useTheme } from '../../hooks/use-theme';
import SubscriptionGate from '../../components/SubscriptionGate';

// Bảng màu map tương ứng với game.tagColor từ web
const TAG_STYLES = {
  blue: { bg: '#dbeafe', text: '#1d4ed8' },
  green: { bg: '#dcfce7', text: '#15803d' },
  amber: { bg: '#fef3c7', text: '#b45309' },
  red: { bg: '#fee2e2', text: '#b91c1c' },
  purple: { bg: '#f3e8ff', text: '#7e22ce' },
  default: { bg: '#e2e8f0', text: '#334155' },
};

type GameMenuItem = {
  id: number;
  title: string;
  icon: string;
  desc: string;
  category: string;
  tag?: string;
  tagColor?: string;
};

const games: GameMenuItem[] = game_DATA;

const isTagColor = (color: string | undefined): color is keyof typeof TAG_STYLES =>
  color !== undefined && Object.prototype.hasOwnProperty.call(TAG_STYLES, color);

export default function GameMenuRoute() {
  return (
    <SubscriptionGate>
      <GameMenu />
    </SubscriptionGate>
  );
}

function GameMenu() {
  // const navigation = useNavigation();
  const router = useRouter();
  const theme = useTheme();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Filter games based on search term and selected category
  const filteredGames = useMemo(() => {
    return games.filter((game) => {
      const keyword = searchTerm.toLowerCase();
      const matchesSearch =
        game.title.toLowerCase().includes(keyword) ||
        game.desc.toLowerCase().includes(keyword);
      const matchesCategory =
        selectedCategory === 'all' || game.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, selectedCategory]);

  // Header + search box + category scroll
  const renderHeader = () => (
    <View style={styles.headerWrapper}>
      {/* Banner Header */}
      <View style={styles.arcadeHeader}>
        <View style={styles.headerTextCol}>
          <Text style={styles.eyebrow}>IELTS GAMES</Text>
          <Text style={styles.mainTitle}>
            Game <Text style={styles.mainTitleAccent}>Center</Text>
          </Text>
          <Text style={styles.subtitle}>
            Learn IELTS through fun and engaging challenges.
          </Text>
        </View>

        <View style={styles.gameCountBadge}>
          <Text style={styles.gameCountNumber}>{games.length}</Text>
          <Text style={styles.gameCountLabel}>Games</Text>
        </View>
      </View>

      {/* Ô tìm kiếm */}
      <View style={[
        styles.searchBox,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      <Search color={theme.textSecondary} size={18} />
        <TextInput
        style={[styles.searchInput, { color: theme.text }]}
          placeholder="Search games..."
          placeholderTextColor="#94a3b8"
          value={searchTerm}
          onChangeText={setSearchTerm}
          clearButtonMode="while-editing"
        />
      </View>

      {/* Thanh chọn danh mục cuộn ngang */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.id;
          return (
            <TouchableOpacity
              key={cat.id}
              activeOpacity={0.8}
              onPress={() => setSelectedCategory(cat.id)}
              style={[
                styles.categoryBtn,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                isActive && styles.categoryBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.categoryBtnText,
                  { color: theme.textSecondary },
                  isActive && styles.categoryBtnTextActive,
                ]}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  // Thẻ từng game (Card)
  const renderGameCard = ({ item: game }: { item: GameMenuItem }) => {
    const tagStyle = isTagColor(game.tagColor)
      ? TAG_STYLES[game.tagColor]
      : TAG_STYLES.default;
    const shortDesc = game.desc.replace(/•/g, '').split('goal:')[0].trim();

    return (
      // <TouchableOpacity
      //   activeOpacity={0.85}
      //   style={styles.gameCard}
      //   onPress={() => navigation.navigate('GameDetail', { gameId: game.id })}
      // >
        <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.gameCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
            onPress={() => 
              // router.push(`/games/${game.id}/detail`)}
              router.push({
                pathname: '/games/[id]/detail',
                params: { id: String(game.id) },
            })
          }
        >

        {game.tag && (
          <View style={[styles.gameTag, { backgroundColor: tagStyle.bg }]}>
            <Text style={[styles.gameTagText, { color: tagStyle.text }]}>
              {game.tag}
            </Text>
          </View>
        )}

        <View style={styles.cardThumbnail}>
          <Text style={styles.gameEmoji}>{game.icon}</Text>
        </View>

        <View style={styles.cardInfo}>
          <Text style={[styles.cardCategory, { color: theme.textSecondary }]}>{game.category}</Text>
          <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={2}>
            {game.title}
          </Text>
          <Text style={[styles.cardDesc, { color: theme.textSecondary }]} numberOfLines={3}>
            {shortDesc}
          </Text>

          <View style={styles.playHintRow}>
            <Text style={styles.playHintText}>View instructions</Text>
            {/* <ArrowRight color="#2563eb" size={14} /> */}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Màn hình trống khi không tìm thấy game
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Search color="#94a3b8" size={40} />
      <Text style={[styles.emptyTitle, { color: theme.text }]}>No games found</Text>
      <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
        Try a different search term or select a different skill category.
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <FlatList
        data={filteredGames}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderGameCard}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  listContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  headerWrapper: {
    marginBottom: 16,
    gap: 14,
  },
  arcadeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: 18,
    borderRadius: 16,
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
  },
  mainTitleAccent: {
    color: '#fbbf24',
  },
  subtitle: {
    color: '#cbd5e1',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  gameCountBadge: {
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  gameCountNumber: {
    color: '#fbbf24',
    fontSize: 20,
    fontWeight: '800',
  },
  gameCountLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
  },
  categoryScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  categoryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  categoryBtnActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  categoryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  categoryBtnTextActive: {
    color: '#ffffff',
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  gameCard: {
    width: '48.2%',
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'space-between',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  gameTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  gameTagText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cardThumbnail: {
    height: 64,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  gameEmoji: {
    fontSize: 32,
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardCategory: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
    marginBottom: 10,
  },
  playHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 'auto',
  },
  playHintText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },
});
