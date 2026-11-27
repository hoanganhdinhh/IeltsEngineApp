// src/app/games/[id]/index.tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import SubscriptionGate from '../../../components/SubscriptionGate';
import DataPickerGame from '../../../components/games/DataPickerGame';
import BrainstormBlink from '../../../components/games/BrainstormBlink';
import GrammarSniper from '../../../components/games/GrammarSniper';
import CollocationTetris from '../../../components/games/CollocationTetris';
import SentenceScramble from '../../../components/games/SentenceScramble';
import VocabGame from '../../../components/games/VocabGame';
import LinkerChainGame from '../../../components/games/LinkerChainGame';
import PunctuationMaze from '../../../components/games/PunctuationMaze';
import ParagraphPuzzle from '../../../components/games/ParagraphPuzzle';
import ParaphraseSprint from '../../../components/games/ParaphraseSprint';
import { useTheme } from '../../../hooks/use-theme';

export default function PlayGameRoute() {
  return (
    <SubscriptionGate>
      <PlayGameScreen />
    </SubscriptionGate>
  );
}

function PlayGameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();

  // Thay số 1 bên dưới bằng đúng số id của Data Picker trong file gamedetail.js
  switch (Number(id)) {
    case 1:
      return <DataPickerGame />;
    case 2:
      return <SentenceScramble />;
    case 3:
      return <GrammarSniper />;
    case 4:
      return <VocabGame />;
    case 5:
      return <LinkerChainGame />;
    case 6:
      return <BrainstormBlink />;
    case 7:
      return <PunctuationMaze />;
    case 8:
      return <ParagraphPuzzle />;
    case 9:
      return <ParaphraseSprint />;
    case 10:
      return <CollocationTetris />;
    default:
      return (
        <View style={[styles.center, { backgroundColor: theme.background }]}>
          <Text style={[styles.text, { color: theme.text }]}>Chưa gắn giao diện cho Game ID: {id}</Text>
          <TouchableOpacity style={styles.btn} onPress={() => router.back()}>
            <Text style={styles.btnText}>Back</Text>
          </TouchableOpacity>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  text: { fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  btn: { backgroundColor: '#0f172a', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: 'bold' },
});
