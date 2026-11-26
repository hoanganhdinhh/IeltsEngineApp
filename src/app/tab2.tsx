import React, { useState, useEffect } from 'react';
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
import {
  useAudioRecorder,
  useAudioPlayer,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio';
import axios from 'axios';

// Thay bằng địa chỉ IP máy tính đang chạy Backend của bạn
const API_SPEAKING_URL = 'http://192.168.1.245';

export default function SpeakingGradingScreen() {
  const [selectedPart, setSelectedPart] = useState('Part 2');
  const [question, setQuestion] = useState('');
  
  // Khởi tạo bộ ghi âm và phát lại của expo-audio
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioUri, setAudioUri] = useState(null);
  
  // Trình phát lại âm thanh để nghe thử trước khi nộp
  const player = useAudioPlayer(audioUri ? { uri: audioUri } : null);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  // Bộ đếm giây khi đang ghi âm
  useEffect(() => {
    let interval = null;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  // Định dạng thời gian mm:ss
  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;
  };

  // Bắt đầu ghi âm
    const startRecording = async () => {
    try {
      // 1. Xin quyền truy cập Micro
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        Alert.alert('Cấp quyền', 'Vui lòng vào Cài đặt iPhone -> Expo Go -> Bật Micro.');
        return;
      }

      // 2. Bắt buộc bật chế độ cho phép ghi âm trên iOS
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      if (player.playing) {
        player.pause();
      }

      // 3. Chuẩn bị và bắt đầu ghi âm
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();

      setIsRecording(true);
      setRecordSeconds(0);
      setAudioUri(null);
      setResult(null);
    } catch (err) {
      console.error('Lỗi chi tiết Micro:', err);
      Alert.alert('Lỗi Micro', err.message || 'Không thể khởi động Micro.');
    }
  };


  // Dừng ghi âm
  const stopRecording = async () => {
    try {
      await audioRecorder.stop();
      setIsRecording(false);
      setAudioUri(audioRecorder.uri);
    } catch (err) {
      console.error('Lỗi dừng ghi âm:', err);
    }
  };

  // Nghe lại đoạn ghi âm
  const togglePlayback = () => {
    if (!audioUri) return;
    if (player.playing) {
      player.pause();
    } else {
      player.seekTo(0);
      player.play();
    }
  };

  // Gửi câu hỏi + file âm thanh lên Backend
  const handleSubmit = async () => {
    if (question.trim() === '') {
      Alert.alert('Thiếu câu hỏi', 'Vui lòng nhập câu hỏi IELTS Speaking trước khi nộp bài.');
      return;
    }

    if (!audioUri) {
      Alert.alert('Chưa có ghi âm', 'Vui lòng ghi âm câu trả lời của bạn.');
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('part', selectedPart);
      formData.append('question', question.trim());
      formData.append('audio', {
        uri: audioUri,
        type: 'audio/m4a',
        name: 'speaking_answer.m4a',
      });

      const response = await axios.post(API_SPEAKING_URL, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setResult(response.data);
    } catch (error) {
      console.error('Lỗi chấm Speaking:', error);
      Alert.alert(
        'Lỗi kết nối',
        'Không thể gửi bài nói lên Server. Hãy kiểm tra lại địa chỉ IP và Backend Node.js.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
        <Text style={styles.header}>Chấm Điểm IELTS Speaking AI</Text>

        {/* 1. Chọn Part 1, 2 hoặc 3 */}
        <Text style={styles.sectionLabel}>1. Chọn phần thi:</Text>
        <View style={styles.partSelector}>
          {['Part 1', 'Part 2', 'Part 3'].map((part) => {
            const isActive = selectedPart === part;
            return (
              <TouchableOpacity
                key={part}
                style={[styles.partBtn, isActive && styles.partBtnActive]}
                onPress={() => {
                  setSelectedPart(part);
                  setResult(null);
                }}
              >
                <Text style={[styles.partBtnText, isActive && styles.partBtnTextActive]}>
                  {part}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 2. Nhập câu hỏi Speaking */}
        <Text style={styles.sectionLabel}>2. Nhập câu hỏi ({selectedPart}):</Text>
        <TextInput
          style={styles.questionInput}
          multiline
          placeholder={
            selectedPart === 'Part 1'
              ? 'Ví dụ: Do you prefer spending time with family or friends?'
              : selectedPart === 'Part 2'
              ? 'Ví dụ: Describe a book that you have recently read and enjoyed...'
              : 'Ví dụ: Why do you think some people prefer reading e-books over paper books?'
          }
          placeholderTextColor="#94a3b8"
          value={question}
          onChangeText={setQuestion}
          textAlignVertical="top"
        />

        {/* 3. Khu vực Ghi âm */}
        <Text style={styles.sectionLabel}>3. Ghi âm câu trả lời:</Text>
        <View style={styles.recorderBox}>
          <Text style={styles.timerText}>{formatTime(recordSeconds)}</Text>
          <Text style={styles.statusText}>
            {isRecording
              ? 'Đang thu âm giọng nói...'
              : audioUri
              ? 'Đã lưu bản ghi âm sẵn sàng nộp'
              : 'Nhấn nút bên dưới để bắt đầu nói'}
          </Text>

          <TouchableOpacity
            style={[styles.recordBtn, isRecording && styles.recordBtnActive]}
            onPress={isRecording ? stopRecording : startRecording}
          >
            <Text style={styles.recordBtnText}>
              {isRecording ? '⏹ Dừng Ghi Âm' : '🎙 Bắt Đầu Ghi Âm'}
            </Text>
          </TouchableOpacity>

          {/* Nút nghe lại sau khi ghi âm xong */}
          {audioUri && !isRecording && (
            <TouchableOpacity style={styles.playBtn} onPress={togglePlayback}>
              <Text style={styles.playBtnText}>
                {player.playing ? '⏸ Tạm dừng nghe' : '▶️ Nghe lại bản ghi âm'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 4. Nút Submit */}
        <TouchableOpacity
          style={[
            styles.submitBtn,
            (!audioUri || isRecording || loading) && styles.submitBtnDisabled,
          ]}
          onPress={handleSubmit}
          disabled={!audioUri || isRecording || loading}
        >
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.submitBtnText}>AI đang nghe và chấm điểm...</Text>
            </View>
          ) : (
            <Text style={styles.submitBtnText}>Submit & Chấm Điểm</Text>
          )}
        </TouchableOpacity>

        {/* 5. Hiển thị Kết quả chấm điểm */}
        {result && (
          <View style={styles.resultCard}>
            <View style={styles.overallBox}>
              <Text style={styles.overallLabel}>OVERALL SPEAKING BAND ({selectedPart})</Text>
              <Text style={styles.overallScore}>{result.overall_band}</Text>
            </View>

            {/* Bảng điểm 4 tiêu chí Speaking */}
            <View style={styles.criteriaContainer}>
              <View style={styles.criteriaItem}>
                <Text style={styles.criteriaName}>Fluency & Coherence</Text>
                <Text style={styles.criteriaScore}>{result.fluency_band || '-'}</Text>
              </View>
              <View style={styles.criteriaItem}>
                <Text style={styles.criteriaName}>Lexical Resource</Text>
                <Text style={styles.criteriaScore}>{result.lexical_band || '-'}</Text>
              </View>
              <View style={styles.criteriaItem}>
                <Text style={styles.criteriaName}>Grammar Range</Text>
                <Text style={styles.criteriaScore}>{result.grammar_band || '-'}</Text>
              </View>
              <View style={styles.criteriaItem}>
                <Text style={styles.criteriaName}>Pronunciation</Text>
                <Text style={styles.criteriaScore}>{result.pronunciation_band || '-'}</Text>
              </View>
            </View>

            {/* Nội dung AI nghe được (Transcript) */}
            <Text style={styles.subHeader}>Nội dung AI nghe được (Transcript):</Text>
            <View style={styles.transcriptBox}>
              <Text style={styles.transcriptText}>"{result.transcript}"</Text>
            </View>

            {/* Nhận xét chi tiết */}
            <Text style={styles.subHeader}>Nhận xét & Gợi ý nâng band:</Text>
            <Text style={styles.feedbackBody}>{result.feedback}</Text>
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
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 16,
    textAlign: 'center',
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    },
    partSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    },
    partBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    },
    partBtnActive: {
    backgroundColor: '#2563eb',
    borderColor: '#1d4ed8',
    },
    partBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    },
    partBtnTextActive: {
    color: '#ffffff',
    },
    questionInput: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 12,
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    fontSize: 15,
    color: '#1e293b',
    marginBottom: 16,
    },
    recorderBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 18,
    },
    timerText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 4,
    },
    statusText: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 16,
    },
    recordBtn: {
    backgroundColor: '#ef4444',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 50,
    },
    recordBtnActive: {
    backgroundColor: '#991b1b',
    },
    recordBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    },
    playBtn: {
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: '#e0f2fe',
    },
    playBtnText: {
    color: '#0369a1',
    fontWeight: '600',
    fontSize: 14,
    },
    submitBtn: {
    backgroundColor: '#16a34a',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 24,
    },
    submitBtnDisabled: {
    backgroundColor: '#94a3b8',
    },
    loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    },
    submitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    },
    resultCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    },
    overallBox: {
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
    },
    overallLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e40af',
    marginBottom: 4,
    },
    overallScore: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#2563eb',
    },
    criteriaContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 12,
    },
    criteriaItem: {
    width: '48%',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    },
    criteriaName: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
    },
    criteriaScore: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    },
    subHeader: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 6,
    },
    transcriptBox: {
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#3b82f6',
    marginBottom: 12,
    },
    transcriptText: {
    fontStyle: 'italic',
    color: '#334155',
    lineHeight: 21,
    },
    feedbackBody: {
    fontSize: 15,
    lineHeight: 23,
    color: '#334155',
    },
});