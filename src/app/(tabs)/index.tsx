import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import axios from 'axios';
import { signOut } from 'firebase/auth';
import { auth } from '../../../firebaseConfig';
import { useTheme } from '../../hooks/use-theme';

// Đã sửa lại đúng cổng 5000 khớp với Flask Backend
const API_URL = 'https://ieltsapi.hoanganh.cloud/score';

export default function WritingGradingScreen() {
  const theme = useTheme();
  const [selectedTask, setSelectedTask] = useState('Task 2');
  const [prompt, setPrompt] = useState('');
  const [essay, setEssay] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const wordCount = essay.trim() === '' ? 0 : essay.trim().split(/\s+/).length;
  const minWords = selectedTask === 'Task 1' ? 150 : 250;

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      Alert.alert('Error', 'Could not sign out at this time.');
    }
  };

  const handleSelectTask = (task) => {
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
      // Gửi đúng tên biến mà Flask Backend đang chờ: task_type, question, essay
      const response = await axios.post(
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
      console.error('Lỗi chấm bài:', error);
      Alert.alert(
        'Lỗi kết nối',
        'Không thể kết nối đến Server AI. Hãy kiểm tra lại IP (192.168.1.237:5000) và đảm bảo Python Backend đang chạy.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={[styles.container, { backgroundColor: theme.background }]}
        contentContainerStyle={{ paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <Text style={[styles.header, { color: theme.text }]}>Scoring Writing IELTS</Text>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            {/* <Text style={styles.logoutText}>Thoát</Text> */}
          </TouchableOpacity>
        </View>

        {/* 1. Bộ chọn Task */}
        <Text style={[styles.sectionLabel, { color: theme.text }]}>1. Choose Task:</Text>
        <View style={styles.taskSelector}>
          {['Task 1', 'Task 2'].map((task) => {
            const isActive = selectedTask === task;
            return (
              <TouchableOpacity
                key={task}
                style={[
                  styles.taskBtn,
                  { backgroundColor: theme.backgroundSelected, borderColor: theme.border },
                  isActive && styles.taskBtnActive,
                ]}
                onPress={() => handleSelectTask(task)}
              >
                <Text style={[
                  styles.taskBtnText,
                  { color: theme.textSecondary },
                  isActive && styles.taskBtnTextActive,
                ]}>
                  {task} {task === 'Task 1' ? '(150 words)' : '(250 words)'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 2. Ô nhập Đề bài */}
        <Text style={[styles.sectionLabel, { color: theme.text }]}>2. Enter the task ({selectedTask}):</Text>
        <TextInput
          style={[
            styles.promptInput,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border, color: theme.text },
          ]}
          multiline
          placeholder={
            selectedTask === 'Task 1'
              ? 'For example: The chart below shows the percentage of households...'
              : 'For example: Some people think that parents should teach children...'
          }
          placeholderTextColor="#94a3b8"
          value={prompt}
          onChangeText={setPrompt}
          textAlignVertical="top"
        />

        {/* 3. Ô nhập Bài làm */}
        <View style={styles.essayHeaderRow}>
          <Text style={[styles.sectionLabel, { color: theme.text }]}>3. Enter your essay:</Text>
          <Text
            style={[
              styles.wordCountText,
              wordCount >= minWords ? styles.wordCountGood : styles.wordCountWarn,
            ]}
          >
            {wordCount} / {minWords} words
          </Text>
        </View>
        <TextInput
          style={[
            styles.essayInput,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border, color: theme.text },
          ]}
          multiline
          placeholder="Enter your entire English essay here..."
          placeholderTextColor="#94a3b8"
          value={essay}
          onChangeText={setEssay}
          textAlignVertical="top"
        />

        {/* 4. Nút Submit */}
        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.submitBtnText}>AI is analyzing...</Text>
            </View>
          ) : (
            <Text style={styles.submitBtnText}>Submit</Text>
          )}
        </TouchableOpacity>

        {/* 5. Hiển thị Kết quả */}
        {result && (
          <View style={[
            styles.resultCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
            <View style={[styles.overallBox, { backgroundColor: theme.backgroundSelected, borderColor: theme.border }]}>
              <Text style={[styles.overallLabel, { color: theme.primary }]}>OVERALL BAND SCORE ({selectedTask})</Text>
              <Text style={[styles.overallScore, { color: theme.text }]}>{result.final_band_score}</Text>
              <Text style={[styles.subScoreText, { color: theme.textSecondary }]}>
                ML Model: {result.ml_overall_score} | Rubric: {result.rubric_overall_score}
              </Text>
            </View>

            {/* Bảng điểm 4 tiêu chí đọc từ criteria_scores */}
            {result.criteria_scores && (
              <View style={styles.criteriaContainer}>
                <View style={styles.criteriaItem}>
                  <Text style={[styles.criteriaName, { color: theme.textSecondary }]}>
                    {selectedTask === 'Task 1' ? 'Task Achievement' : 'Task Response'}
                  </Text>
                  <Text style={[styles.criteriaScore, { color: theme.text }]}>
                    {result.criteria_scores.task_achievement}
                  </Text>
                </View>

                <View style={styles.criteriaItem}>
                  <Text style={[styles.criteriaName, { color: theme.textSecondary }]}>Coherence & Cohesion</Text>
                  <Text style={[styles.criteriaScore, { color: theme.text }]}>
                    {result.criteria_scores.coherence_cohesion}
                  </Text>
                </View>

                <View style={styles.criteriaItem}>
                  <Text style={[styles.criteriaName, { color: theme.textSecondary }]}>Lexical Resource</Text>
                  <Text style={[styles.criteriaScore, { color: theme.text }]}>
                    {result.criteria_scores.lexical_resource}
                  </Text>
                </View>

                <View style={styles.criteriaItem}>
                  <Text style={[styles.criteriaName, { color: theme.textSecondary }]}>Grammatical Range</Text>
                  <Text style={[styles.criteriaScore, { color: theme.text }]}>
                    {result.criteria_scores.grammar_range_accuracy}
                  </Text>
                </View>
              </View>
            )}

            {/* Nhận xét chi tiết (Hỗ trợ cả dạng danh sách mảng hoặc chuỗi chữ) */}
            <Text style={[styles.feedbackHeader, { color: theme.text }]}>Feedback and Suggestions:</Text>
            {Array.isArray(result.feedback) ? (
              result.feedback.map((item, index) => (
                <Text key={index} style={[styles.feedbackItem, { color: theme.textSecondary }]}>
                  • {item}
                </Text>
              ))
            ) : (
              <Text style={[styles.feedbackBody, { color: theme.textSecondary }]}>{result.feedback}</Text>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingTop: 55,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  logoutBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  logoutText: {
    color: '#dc2626',
    fontWeight: '600',
    fontSize: 13,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  taskSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  taskBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  taskBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#1d4ed8',
  },
  taskBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  taskBtnTextActive: {
    color: '#ffffff',
  },
  promptInput: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 12,
    minHeight: 90,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    fontSize: 15,
    color: '#1e293b',
    marginBottom: 16,
  },
  essayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  wordCountText: {
    fontSize: 13,
    fontWeight: '700',
  },
  wordCountGood: {
    color: '#16a34a',
  },
  wordCountWarn: {
    color: '#ea580c',
  },
  essayInput: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 12,
    minHeight: 180,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    fontSize: 15,
    color: '#1e293b',
    marginBottom: 20,
  },
  submitBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 24,
  },
  submitBtnDisabled: {
  backgroundColor: '#93c5fd',
  },
  loadingRow: {
  flexDirection: 'row',
  alignItems: 'center',
  },
  submitBtnText: {
  color: '#ffffff',
  fontSize: 16,
  fontWeight: '700',
  },
  resultCard: {
  backgroundColor: '#ffffff',
  borderRadius: 12,
  padding: 16,
  borderWidth: 1,
  borderColor: '#cbd5e1',
  marginBottom: 20,
  },
  overallBox: {
  backgroundColor: '#eff6ff',
  padding: 16,
  borderRadius: 8,
  alignItems: 'center',
  marginBottom: 16,
  borderWidth: 1,
  borderColor: '#bfdbfe',
  },
  overallLabel: {
  fontSize: 13,
  fontWeight: '700',
  color: '#1d4ed8',
  marginBottom: 4,
  },
  overallScore: {
  fontSize: 36,
  fontWeight: '800',
  color: '#1e3a8a',
  },
  subScoreText: {
  fontSize: 12,
  color: '#475569',
  marginTop: 4,
  fontWeight: '500',
  },
  criteriaContainer: {
  marginBottom: 16,
  },
  criteriaItem: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  paddingVertical: 10,
  borderBottomWidth: 1,
  borderBottomColor: '#f1f5f9',
  },
  criteriaName: {
  fontSize: 14,
  color: '#334155',
  fontWeight: '500',
  },
  criteriaScore: {
  fontSize: 15,
  fontWeight: '700',
  color: '#0f172a',
  },
  feedbackHeader: {
  fontSize: 16,
  fontWeight: '700',
  color: '#0f172a',
  marginBottom: 8,
  },
  feedbackBody: {
  fontSize: 14,
  color: '#334155',
  lineHeight: 22,
  },
  feedbackItem: {
  fontSize: 14,
  color: '#334155',
  lineHeight: 22,
  marginBottom: 6,
  },
});