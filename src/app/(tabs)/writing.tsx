import axios, { isAxiosError } from 'axios';
import { signOut } from 'firebase/auth';
import {
  Award,
  FileText,
  PenLine,
  Sparkles,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { auth } from '../../../firebaseConfig';
import { useTheme } from '../../hooks/use-theme';

const apiBaseUrl =
  process.env.EXPO_PUBLIC_WRITING_API_URL || 'https://192.168.1.245:5000';
const API_URL = `${apiBaseUrl.replace(/\/$/, '')}/score`;

interface WritingApiResponse {
  ml_overall_score: number;
  rubric_overall_score: number;
  final_band_score: number;
  criteria_scores: {
    task_achievement: number;
    coherence_cohesion: number;
    lexical_resource: number;
    grammar_range_accuracy: number;
  };
  feedback: string | string[];
}

export default function WritingGradingScreen() {
  const theme = useTheme();
  const [selectedTask, setSelectedTask] = useState('Task 2');
  const [prompt, setPrompt] = useState('');
  const [essay, setEssay] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WritingApiResponse | null>(null);

  const wordCount = essay.trim() === '' ? 0 : essay.trim().split(/\s+/).length;
  const minWords = selectedTask === 'Task 1' ? 150 : 250;
  const wordProgress = Math.min(wordCount / minWords, 1);
  const criteria = result
    ? [
        {
          label: selectedTask === 'Task 1' ? 'Task Achievement' : 'Task Response',
          score: result.criteria_scores.task_achievement,
        },
        { label: 'Coherence & Cohesion', score: result.criteria_scores.coherence_cohesion },
        { label: 'Lexical Resource', score: result.criteria_scores.lexical_resource },
        { label: 'Grammar Range & Accuracy', score: result.criteria_scores.grammar_range_accuracy },
      ]
    : [];

  const handleSelectTask = (task: string) => {
    setSelectedTask(task);
    setResult(null);
  };

  const handleSubmit = async () => {
    if (prompt.trim() === '') {
      Alert.alert('Error', 'Please enter the IELTS Writing question.');
      return;
    }

    if (wordCount < 30) {
      Alert.alert(
        'Essay too short',
        'Please write at least 30 words for the AI to grade.'
      );
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await axios.post<WritingApiResponse>(
        API_URL,
        {
          task_type: selectedTask,
          question: prompt.trim(),
          essay: essay.trim(),
        },
        { timeout: 30000 }
      );

      setResult(response.data);
    } catch (error) {
      console.error('Error submitting essay for grading:', error);
      Alert.alert(
        'Error',
        isAxiosError<{ error?: string }>(error)
          ? error.response?.data?.error ??
              'Cannot connect to the grading service. Please try again later.'
          : 'An unexpected error occurred while grading. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <View style={styles.brand}>
            {/* <View style={[styles.brandIcon, { backgroundColor: theme.backgroundSelected }]}>
              <Sparkles size={19} color={theme.primary} />
            </View> */}
            <View>
              {/* <Text style={[styles.eyebrow, { color: theme.primary }]}>IELTS PRACTICE</Text> */}
              <Text style={[styles.header, { color: theme.text }]}>Writing Ielts AI </Text>
            </View>
          </View>
          {/* <TouchableOpacity
            onPress={handleLogout}
            style={[styles.logoutBtn, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <LogOut size={18} color={theme.textSecondary} />
          </TouchableOpacity> */}
        </View>

        <View style={[styles.heroCard, { backgroundColor: theme.primary }]}>
          
          <Text style={styles.heroTitle}>Write with purpose.</Text>
          <Text style={styles.heroDescription}>
            Get an estimated band score and clear feedback across the four IELTS criteria.
          </Text>
          <View style={styles.heroFooter}>
            <View style={styles.heroDot} />
            <Text style={styles.heroFooterText}>Task 1 & Task 2 practice</Text>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          {/* <Text style={[styles.stepNumber, { color: theme.primary, backgroundColor: theme.backgroundSelected }]}>01</Text> */}
          <View>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Choose a task</Text>
            <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>Select the format you’re practising</Text>
          </View>
        </View>
        <View style={styles.taskSelector}>
          {['Task 1', 'Task 2'].map((task: string) => {
            const isActive = selectedTask === task;
            return (
              <TouchableOpacity
                key={task}
                style={[
                  styles.taskBtn,
                  {
                    backgroundColor: isActive ? theme.backgroundSelected : theme.backgroundElement,
                    borderColor: isActive ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => handleSelectTask(task)}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
              >
                <View style={[styles.taskIcon, { backgroundColor: isActive ? theme.primary : theme.backgroundSelected }]}>
                  {task === 'Task 1' ? (
                    <FileText size={18} color={isActive ? '#ffffff' : theme.primary} />
                  ) : (
                    <PenLine size={18} color={isActive ? '#ffffff' : theme.primary} />
                  )}
                </View>
                <View style={styles.taskTextGroup}>
                  <Text style={[styles.taskBtnText, { color: theme.text }]}>{task}</Text>
                  <Text style={[styles.taskSubtitle, { color: theme.textSecondary }]}>
                    {task === 'Task 1' ? 'Report · 150 words' : 'Essay · 250 words'}
                  </Text>
                </View>
                <View style={[styles.taskRadio, { borderColor: isActive ? theme.primary : theme.border }]}>
                  {isActive && <View style={[styles.taskRadioInner, { backgroundColor: theme.primary }]} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.sectionHeading}>
          {/* <Text style={[styles.stepNumber, { color: theme.primary, backgroundColor: theme.backgroundSelected }]}>02</Text> */}
          <View>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Add the question</Text>
            <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>Paste or type your IELTS prompt</Text>
          </View>
        </View>
        <View style={[styles.inputCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.inputTitleRow}>
            <View style={[styles.inputIcon, { backgroundColor: theme.backgroundSelected }]}>
              <FileText size={17} color={theme.primary} />
            </View>
            <Text style={[styles.inputTitle, { color: theme.text }]}>Writing topic</Text>
          </View>
          <TextInput
            style={[styles.textInput, styles.promptInput, { color: theme.text }]}
            multiline
            placeholder={
              selectedTask === 'Task 1'
                ? 'e.g. The chart below shows the percentage of households...'
                : 'e.g. Some people believe that parents should teach children...'
            }
            placeholderTextColor={theme.textSecondary}
            value={prompt}
            onChangeText={setPrompt}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.sectionHeading}>
          {/* <Text style={[styles.stepNumber, { color: theme.primary, backgroundColor: theme.backgroundSelected }]}>03</Text> */}
          <View style={styles.essaySectionHeading}>
            <View>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Write your response</Text>
              <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>Your essay is scored against IELTS criteria</Text>
            </View>
            <View style={[styles.wordBadge, { backgroundColor: theme.backgroundSelected }]}>
              <Text style={[styles.wordCountText, { color: wordCount >= minWords ? '#16a34a' : theme.primary }]}>
                {wordCount} / {minWords}
              </Text>
            </View>
          </View>
        </View>
        <View style={[styles.inputCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.inputTitleRow}>
            <View style={[styles.inputIcon, { backgroundColor: theme.backgroundSelected }]}>
              <PenLine size={17} color={theme.primary} />
            </View>
            <Text style={[styles.inputTitle, { color: theme.text }]}>Your essay</Text>
            <Text style={[styles.wordUnit, { color: theme.textSecondary }]}>words</Text>
          </View>
          <TextInput
            style={[styles.textInput, styles.essayInput, { color: theme.text }]}
            multiline
            placeholder="Write your full essay here..."
            placeholderTextColor={theme.textSecondary}
            value={essay}
            onChangeText={setEssay}
            textAlignVertical="top"
          />
          <View style={[styles.progressTrack, { backgroundColor: theme.backgroundSelected }]}>
            <View
              style={[
                styles.progressValue,
                {
                  width: `${wordProgress * 100}%`,
                  backgroundColor: wordCount >= minWords ? '#16a34a' : theme.primary,
                },
              ]}
            />
          </View>
          <Text style={[styles.inputHint, { color: theme.textSecondary }]}>
            Minimum 30 words to submit · Aim for {minWords} words
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: theme.primary }, loading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
          accessibilityRole="button"
        >
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#fff" />
              <Text style={styles.submitBtnText}>Scoring your essay...</Text>
            </View>
          ) : (
            <View style={styles.loadingRow}>
              {/* <Sparkles size={19} color="#ffffff" /> */}
              <Text style={styles.submitBtnText}>Submit Essay</Text>
            </View>
          )}
        </TouchableOpacity>

        {result && (
          <View style={[
            styles.resultCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
            <View style={styles.resultHeader}>
              <View style={[styles.resultIcon, { backgroundColor: theme.backgroundSelected }]}>
                <Award size={20} color={theme.primary} />
              </View>
              <View>
                <Text style={[styles.resultTitle, { color: theme.text }]}>Your estimated band</Text>
                <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>{selectedTask} assessment</Text>
              </View>
            </View>
            <View style={styles.scoreRow}>
              <Text style={[styles.overallScore, { color: theme.primary }]}>{result.final_band_score}</Text>
              <View style={styles.scoreMeta}>
                <Text style={[styles.scoreCaption, { color: theme.textSecondary }]}>OVERALL SCORE</Text>
                <Text style={[styles.scoreRange, { color: theme.text }]}>out of 9.0</Text>
              </View>
              <View style={[styles.modelScores, { backgroundColor: theme.backgroundSelected }]}>
                <Text style={[styles.modelScore, { color: theme.text }]}>ML {result.ml_overall_score}</Text>
                <View style={[styles.modelDivider, { backgroundColor: theme.border }]} />
                <Text style={[styles.modelScore, { color: theme.text }]}>Rubric {result.rubric_overall_score}</Text>
              </View>
            </View>
            <View style={[styles.resultDivider, { backgroundColor: theme.border }]} />
            <Text style={[styles.criteriaHeading, { color: theme.text }]}>Score breakdown</Text>
            <View style={styles.criteriaGrid}>
              {criteria.map((criterion) => (
                <View
                  key={criterion.label}
                  style={[styles.criteriaCard, { backgroundColor: theme.background, borderColor: theme.border }]}
                >
                  <Text style={[styles.criteriaName, { color: theme.textSecondary }]}>{criterion.label}</Text>
                  <Text style={[styles.criteriaScore, { color: theme.text }]}>{criterion.score}</Text>
                </View>
              ))}
            </View>
            <View style={[styles.feedbackBox, { backgroundColor: theme.backgroundSelected }]}>
              <View style={styles.feedbackTitleRow}>
                <Sparkles size={17} color={theme.primary} />
                <Text style={[styles.feedbackHeader, { color: theme.text }]}>Feedback & suggestions</Text>
              </View>
              {Array.isArray(result.feedback) ? (
                result.feedback.map((item, index) => (
                  <Text key={index} style={[styles.feedbackItem, { color: theme.textSecondary }]}>
                    • {item}
                  </Text>
                ))
              ) : (
                <Text style={[styles.feedbackBody, { color: theme.textSecondary }]}>
                  {result.feedback}
                </Text>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 120,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  header: {
    fontSize: 22,
    fontWeight: '800',
  },
  logoutBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 26,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  heroTag: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 7,
  },
  heroDescription: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 14,
    lineHeight: 21,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#8de0c1',
    marginRight: 8,
  },
  heroFooterText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    marginBottom: 13,
  },
  stepNumber: {
    width: 38,
    height: 38,
    borderRadius: 13,
    textAlign: 'center',
    textAlignVertical: 'center',
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '800',
    marginRight: 11,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  sectionHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  taskSelector: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  taskBtn: {
    flex: 1,
    minHeight: 82,
    padding: 11,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  taskIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  taskTextGroup: {
    flex: 1,
    marginHorizontal: 8,
  },
  taskSubtitle: {
    fontSize: 10,
    marginTop: 4,
  },
  taskRadio: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskRadioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  essaySectionHeading: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wordBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
  },
  wordCountText: {
    fontSize: 11,
    fontWeight: '800',
  },
  inputCard: {
    borderRadius: 17,
    borderWidth: 1,
    padding: 15,
    marginBottom: 7,
  },
  inputTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },
  inputIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  inputTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  wordUnit: {
    fontSize: 11,
    marginLeft: 'auto',
  },
  textInput: {
    fontSize: 14,
    lineHeight: 21,
    padding: 0,
  },
  promptInput: {
    minHeight: 78,
  },
  essayInput: {
    minHeight: 205,
    textAlignVertical: 'top',
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressValue: {
    height: '100%',
    borderRadius: 3,
  },
  inputHint: {
    fontSize: 11,
    marginTop: 9,
  },
  submitBtn: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 22,
  },
  submitBtnDisabled: {
    opacity: 0.72,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 9,
  },
  resultCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 17,
    marginBottom: 22,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
  },
  overallScore: {
    fontSize: 52,
    lineHeight: 59,
    fontWeight: '900',
    letterSpacing: -2,
  },
  scoreMeta: {
    marginLeft: 9,
  },
  scoreCaption: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  scoreRange: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  modelScores: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'flex-start',
  },
  modelScore: {
    fontSize: 10,
    fontWeight: '700',
  },
  modelDivider: {
    width: '100%',
    height: 1,
    marginVertical: 5,
  },
  resultDivider: {
    height: 1,
    marginVertical: 17,
  },
  criteriaHeading: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 10,
  },
  criteriaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  criteriaCard: {
    width: '48%',
    minHeight: 91,
    borderRadius: 13,
    borderWidth: 1,
    padding: 11,
    marginBottom: 9,
  },
  criteriaName: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    minHeight: 32,
  },
  criteriaScore: {
    fontSize: 23,
    lineHeight: 27,
    fontWeight: '800',
    marginTop: 4,
  },
  feedbackBox: {
    borderRadius: 15,
    padding: 13,
    marginTop: 7,
  },
  feedbackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 9,
  },
  feedbackHeader: {
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 7,
  },
  feedbackBody: {
    fontSize: 13,
    lineHeight: 21,
  },
  feedbackItem: {
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 5,
  },
});